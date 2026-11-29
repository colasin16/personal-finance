import { and, asc, desc, eq, isNotNull } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import type { Db } from "@/lib/db";
import { agreements, categories, users } from "@/lib/db/schema";
import { UserError } from "@/lib/errors";
import { localizeCategoryName } from "@/lib/i18n/categories";

export type AgreementInput = { title: string; body: string; categoryId: string | null };

const creator = alias(users, "creator");
const editor = alias(users, "editor");

/** The household's agreements, most recently changed first, with their category and who wrote and last edited them. */
export async function listAgreements(db: Db, householdId: string, locale = "en") {
  const rows = await db
    .select({ agreement: agreements, category: categories, createdByName: creator.displayName, updatedByName: editor.displayName })
    .from(agreements)
    .leftJoin(categories, eq(categories.id, agreements.categoryId))
    .leftJoin(creator, eq(creator.id, agreements.createdBy))
    .leftJoin(editor, eq(editor.id, agreements.updatedBy))
    .where(eq(agreements.householdId, householdId))
    .orderBy(desc(agreements.updatedAt), desc(agreements.createdAt));
  return rows.map(({ agreement: a, category: c, createdByName, updatedByName }) => ({
    id: a.id,
    title: a.title,
    body: a.body,
    category: c ? { id: c.id, name: localizeCategoryName(c, locale), icon: c.icon, color: c.color } : null,
    createdBy: a.createdBy,
    createdByName,
    updatedBy: a.updatedBy,
    updatedByName,
    createdAt: a.createdAt,
    updatedAt: a.updatedAt,
  }));
}

export type Agreement = Awaited<ReturnType<typeof listAgreements>>[number];

/** Agreements tied to a category, to show next to its budget and transactions. */
export async function listCategoryAgreements(db: Db, householdId: string) {
  return db
    .select({ id: agreements.id, title: agreements.title, body: agreements.body, categoryId: agreements.categoryId })
    .from(agreements)
    .where(and(eq(agreements.householdId, householdId), isNotNull(agreements.categoryId)))
    .orderBy(asc(agreements.createdAt));
}

async function assertCategory(db: Db, householdId: string, categoryId: string | null) {
  if (!categoryId) return;
  const [found] = await db
    .select({ id: categories.id })
    .from(categories)
    .where(and(eq(categories.id, categoryId), eq(categories.householdId, householdId)));
  if (!found) throw new UserError("category_not_found");
}

export async function createAgreement(db: Db, householdId: string, userId: string, input: AgreementInput) {
  await assertCategory(db, householdId, input.categoryId);
  const [row] = await db
    .insert(agreements)
    .values({ householdId, ...input, createdBy: userId, updatedBy: userId })
    .returning({ id: agreements.id });
  return row!.id;
}

export async function updateAgreement(db: Db, householdId: string, userId: string, id: string, input: AgreementInput) {
  await assertCategory(db, householdId, input.categoryId);
  const updated = await db
    .update(agreements)
    .set({ ...input, updatedBy: userId, updatedAt: new Date() })
    .where(and(eq(agreements.id, id), eq(agreements.householdId, householdId)))
    .returning({ id: agreements.id });
  if (updated.length === 0) throw new UserError("agreement_not_found");
}

export async function deleteAgreement(db: Db, householdId: string, id: string) {
  const deleted = await db
    .delete(agreements)
    .where(and(eq(agreements.id, id), eq(agreements.householdId, householdId)))
    .returning({ id: agreements.id });
  if (deleted.length === 0) throw new UserError("agreement_not_found");
}
