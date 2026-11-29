import { UserError } from "@/lib/errors";
import { randomBytes, randomUUID } from "node:crypto";
import { and, eq, gt, isNull } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/lib/db";
import { isLocale, type Locale } from "@/i18n/config";
import { accountOwners, accounts, householdInvites, householdMembers, households, users } from "@/lib/db/schema";
import { seedHouseholdCategories } from "@/lib/db/seed";
import { compactIban } from "@/lib/domain/redact";
import { ibanHash } from "@/lib/pipeline/process-statement";

export async function userExists(db: Db, email: string) {
  const [row] = await db.select({ id: users.id }).from(users).where(eq(users.email, email.trim().toLowerCase()));
  return Boolean(row);
}

export async function findOrCreateUser(db: Db, email: string, displayName?: string, locale?: Locale) {
  const normalized = email.trim().toLowerCase();
  const [existing] = await db.select().from(users).where(eq(users.email, normalized));
  if (existing) return existing;
  const [created] = await db
    .insert(users)
    .values({ email: normalized, displayName: displayName?.trim() || normalized.split("@")[0]!, locale })
    .returning();
  return created!;
}

/**
 * The app user for a Supabase Auth user. New users get the auth user's id so `auth.uid()` in
 * the Row Level Security policies match; a user created before Supabase Auth is found by email.
 * `locale` (from the sign-up metadata) is only used for new users.
 */
export async function ensureAuthUser(db: Db, authUser: { id: string; email: string; displayName?: string; locale?: unknown }) {
  const [byId] = await db.select().from(users).where(eq(users.id, authUser.id));
  if (byId) return byId;
  const email = authUser.email.trim().toLowerCase();
  const [byEmail] = await db.select().from(users).where(eq(users.email, email));
  if (byEmail) return byEmail;
  const [created] = await db
    .insert(users)
    .values({
      id: authUser.id,
      email,
      displayName: authUser.displayName?.trim() || email.split("@")[0]!,
      locale: isLocale(authUser.locale) ? authUser.locale : undefined,
    })
    .onConflictDoNothing()
    .returning();
  if (created) return created;
  // Created concurrently by another request.
  const [existing] = await db.select().from(users).where(eq(users.id, authUser.id));
  return existing!;
}

export async function getMembership(db: Db, userId: string) {
  const [row] = await db
    .select({ household: households, role: householdMembers.role })
    .from(householdMembers)
    .innerJoin(households, eq(households.id, householdMembers.householdId))
    .where(eq(householdMembers.userId, userId));
  return row ?? null;
}

export async function getMembers(db: Db, householdId: string) {
  return db
    .select({ id: users.id, email: users.email, displayName: users.displayName, avatarUpdatedAt: users.avatarUpdatedAt, role: householdMembers.role })
    .from(householdMembers)
    .innerJoin(users, eq(users.id, householdMembers.userId))
    .where(eq(householdMembers.householdId, householdId))
    .orderBy(householdMembers.joinedAt);
}

export async function createHousehold(db: Db, userId: string, name: string, baseCurrency = "EUR") {
  if (await getMembership(db, userId)) throw new UserError("already_in_household");
  const [household] = await db.insert(households).values({ name: name.trim() || "Our household", baseCurrency }).returning();
  await db.insert(householdMembers).values({ householdId: household!.id, userId, role: "owner" });
  await seedHouseholdCategories(db, household!.id);
  return household!;
}

export async function createInvite(db: Db, householdId: string, invitedBy: string, email: string) {
  const token = randomBytes(24).toString("base64url");
  const [invite] = await db
    .insert(householdInvites)
    .values({
      householdId,
      invitedBy,
      email: email.trim().toLowerCase(),
      token,
      expiresAt: new Date(Date.now() + 14 * 86_400_000),
    })
    .returning();
  return invite!;
}

export async function getInvite(db: Db, token: string) {
  const [row] = await db
    .select({ invite: householdInvites, householdName: households.name })
    .from(householdInvites)
    .innerJoin(households, eq(households.id, householdInvites.householdId))
    .where(and(eq(householdInvites.token, token), isNull(householdInvites.acceptedAt), gt(householdInvites.expiresAt, new Date())));
  return row ?? null;
}

export async function pendingInvitesFor(db: Db, email: string) {
  return db
    .select({ token: householdInvites.token, householdName: households.name })
    .from(householdInvites)
    .innerJoin(households, eq(households.id, householdInvites.householdId))
    .where(
      and(eq(householdInvites.email, email.toLowerCase()), isNull(householdInvites.acceptedAt), gt(householdInvites.expiresAt, new Date())),
    );
}

/** Whether an invite may be accepted by this user: invite links are bound to the address they were sent to. */
export const inviteMatchesUser = (invite: { email: string }, user: { email: string }) => invite.email === user.email.trim().toLowerCase();

export async function acceptInvite(db: Db, token: string, user: { id: string; email: string }) {
  const row = await getInvite(db, token);
  if (!row) throw new UserError("invite_invalid");
  if (!inviteMatchesUser(row.invite, user)) throw new UserError("invite_wrong_email");
  if (await getMembership(db, user.id)) throw new UserError("already_in_household");
  await db.insert(householdMembers).values({ householdId: row.invite.householdId, userId: user.id, role: "member" });
  await db.update(householdInvites).set({ acceptedAt: new Date() }).where(eq(householdInvites.id, row.invite.id));
  return row.invite.householdId;
}

export const accountInputSchema = z
  .object({
    bankId: z.string().min(1),
    name: z.string().trim().min(1, "Give the account a name").max(80),
    iban: z
      .string()
      .trim()
      .transform((v) => compactIban(v))
      .refine((v) => v === "" || /^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(v), "That doesn't look like a valid IBAN")
      .optional(),
    currency: z.string().length(3).default("EUR"),
    type: z.enum(["checking", "savings", "credit", "investment"]).default("checking"),
    isPrivate: z.boolean().default(false),
    owners: z.array(z.object({ userId: z.string().uuid(), sharePct: z.number().min(0).max(100) })).min(1, "Pick at least one owner"),
  })
  .refine((v) => Math.abs(v.owners.reduce((s, o) => s + o.sharePct, 0) - 100) < 0.01, {
    message: "shares_must_total_100",
    path: ["owners"],
  });

export type AccountInput = z.input<typeof accountInputSchema>;

async function assertOwnersAreMembers(db: Db, householdId: string, owners: { userId: string }[]) {
  const members = new Set((await getMembers(db, householdId)).map((m) => m.id));
  if (owners.some((o) => !members.has(o.userId))) throw new UserError("owners_not_members");
}

// No RETURNING below: under Row Level Security a private account is only readable once its owners exist.
export async function createAccount(db: Db, householdId: string, input: AccountInput) {
  const data = accountInputSchema.parse(input);
  await assertOwnersAreMembers(db, householdId, data.owners);
  const id = randomUUID();
  await db.transaction(async (tx) => {
    await tx.insert(accounts).values({
      id,
      householdId,
      bankId: data.bankId,
      name: data.name,
      ibanLast4: data.iban ? data.iban.slice(-4) : null,
      ibanHash: data.iban ? ibanHash(householdId, data.iban) : null,
      currency: data.currency,
      type: data.type,
      isPrivate: data.isPrivate,
    });
    await tx.insert(accountOwners).values(data.owners.map((o) => ({ accountId: id, ...o })));
  });
  return { id };
}

export async function updateAccount(db: Db, householdId: string, accountId: string, input: AccountInput) {
  const data = accountInputSchema.parse(input);
  await assertOwnersAreMembers(db, householdId, data.owners);
  const [current] = await db
    .select({ id: accounts.id })
    .from(accounts)
    .where(and(eq(accounts.id, accountId), eq(accounts.householdId, householdId)));
  if (!current) throw new UserError("account_not_found");

  // Fields first, while this user is still among the owners: Row Level Security only lets them change
  // owners of accounts they can see, and never lets them turn an account into one they can't see.
  await db.transaction(async (tx) => {
    await tx
      .update(accounts)
      .set({
        bankId: data.bankId,
        name: data.name,
        currency: data.currency,
        type: data.type,
        isPrivate: data.isPrivate,
        ...(data.iban ? { ibanLast4: data.iban.slice(-4), ibanHash: ibanHash(householdId, data.iban) } : {}),
      })
      .where(eq(accounts.id, accountId));
    await tx.delete(accountOwners).where(eq(accountOwners.accountId, accountId));
    await tx.insert(accountOwners).values(data.owners.map((o) => ({ accountId, ...o })));
  });
  return { id: accountId };
}
