import { readAvatar } from "@/lib/avatars";
import { getUserDb } from "@/lib/db";
import { getCurrentUser } from "@/lib/server/auth";

export const runtime = "nodejs";

/** Serves a profile photo to the user and their housemates (row level security hides everyone else). */
export async function GET(_request: Request, { params }: { params: Promise<{ userId: string }> }) {
  const { userId } = await params;
  const user = await getCurrentUser();
  if (!user) return new Response("Not signed in", { status: 401 });
  if (!/^[0-9a-f-]{36}$/.test(userId)) return new Response("Not found", { status: 404 });

  const avatar = await readAvatar(await getUserDb(user.id), userId);
  if (!avatar) return new Response("Not found", { status: 404 });
  return new Response(Buffer.from(avatar.bytes), {
    headers: {
      "Content-Type": avatar.type,
      // URLs carry ?v=<updated at>, so a new photo gets a new URL.
      "Cache-Control": "private, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'",
    },
  });
}
