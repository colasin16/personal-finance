import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import type { Db } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { UserError } from "@/lib/errors";
import { getStorage } from "@/lib/services/storage";

/** The browser resizes photos to 256×256 before upload, so anything bigger isn't from the app. */
export const MAX_AVATAR_BYTES = 512 * 1024;

const SIGNATURES: { type: string; matches: (b: Uint8Array) => boolean }[] = [
  { type: "image/jpeg", matches: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { type: "image/png", matches: (b) => [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((v, i) => b[i] === v) },
  { type: "image/webp", matches: (b) => String.fromCharCode(...b.slice(0, 4)) === "RIFF" && String.fromCharCode(...b.slice(8, 12)) === "WEBP" },
];

/** The image type from the file's magic bytes (never trust the declared type); null if it isn't a supported image. */
export function sniffImageType(bytes: Uint8Array) {
  return SIGNATURES.find((s) => s.matches(bytes))?.type ?? null;
}

/** URL of a user's photo, versioned so a new photo replaces cached copies; null when they have none. */
export function avatarUrl(user: { id: string; avatarUpdatedAt: Date | null }) {
  return user.avatarUpdatedAt ? `/api/avatars/${user.id}?v=${user.avatarUpdatedAt.getTime()}` : null;
}

export async function setAvatar(db: Db, userId: string, bytes: Uint8Array) {
  if (bytes.byteLength === 0 || bytes.byteLength > MAX_AVATAR_BYTES) throw new UserError("avatar_too_large");
  if (!sniffImageType(bytes)) throw new UserError("avatar_invalid");
  const path = `avatars/${userId}/${randomUUID()}`;
  await getStorage().put(path, bytes, "application/octet-stream");
  await replaceAvatar(db, userId, path);
}

export async function removeAvatar(db: Db, userId: string) {
  await replaceAvatar(db, userId, null);
}

async function replaceAvatar(db: Db, userId: string, path: string | null) {
  const [previous] = await db.select({ path: users.avatarPath }).from(users).where(eq(users.id, userId));
  await db
    .update(users)
    .set({ avatarPath: path, avatarUpdatedAt: path ? new Date() : null })
    .where(eq(users.id, userId));
  if (previous?.path) await getStorage().remove(previous.path).catch(() => {});
}

/** The photo's bytes and type, if `userId` is visible to the caller (RLS: themselves or a housemate). */
export async function readAvatar(db: Db, userId: string) {
  const [row] = await db.select({ path: users.avatarPath }).from(users).where(eq(users.id, userId));
  if (!row?.path) return null;
  const bytes = await getStorage().get(row.path);
  const type = sniffImageType(bytes);
  return type ? { bytes, type } : null;
}
