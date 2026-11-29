"use server";

import { revalidatePath } from "next/cache";
import { removeAvatar, setAvatar } from "@/lib/avatars";
import { UserError } from "@/lib/errors";
import { requireContext } from "@/lib/server/auth";
import { fail, ok, type ActionResult } from "./result";

export async function updateAvatarAction(formData: FormData): Promise<ActionResult> {
  try {
    const { db, user } = await requireContext();
    const file = formData.get("avatar");
    if (!(file instanceof File)) throw new UserError("avatar_invalid");
    await setAvatar(db, user.id, new Uint8Array(await file.arrayBuffer()));
    revalidatePath("/", "layout");
    return ok();
  } catch (error) {
    return fail(error);
  }
}

export async function removeAvatarAction(): Promise<ActionResult> {
  try {
    const { db, user } = await requireContext();
    await removeAvatar(db, user.id);
    revalidatePath("/", "layout");
    return ok();
  } catch (error) {
    return fail(error);
  }
}
