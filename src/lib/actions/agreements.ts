"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createAgreement, deleteAgreement, updateAgreement } from "@/lib/agreements";
import { requireContext } from "@/lib/server/auth";
import { fail, ok, type ActionResult } from "./result";

const input = z.object({
  title: z.string().trim().min(1, "invalid_input").max(120),
  body: z.string().trim().max(2000),
  categoryId: z.string().uuid().nullable(),
});

// Agreements show on their page, next to budgets and in transaction details (transactions and statements).
const revalidate = () => revalidatePath("/", "layout");

/** Creates an agreement, or updates it when `id` is given. Any household member may edit any agreement. */
export async function saveAgreementAction(id: string | null, values: z.input<typeof input>): Promise<ActionResult<{ id: string }>> {
  try {
    const { db, user, household } = await requireContext();
    const data = input.parse(values);
    if (id) await updateAgreement(db, household.id, user.id, z.string().uuid().parse(id), data);
    const savedId = id ?? (await createAgreement(db, household.id, user.id, data));
    revalidate();
    return ok({ id: savedId });
  } catch (error) {
    return fail(error);
  }
}

export async function deleteAgreementAction(id: string): Promise<ActionResult> {
  try {
    const { db, household } = await requireContext();
    await deleteAgreement(db, household.id, z.string().uuid().parse(id));
    revalidate();
    return ok();
  } catch (error) {
    return fail(error);
  }
}
