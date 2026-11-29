"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Camera, Loader2, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { removeAvatarAction, updateAvatarAction } from "@/lib/actions/profile";
import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/users/user-avatar";

const SIZE = 256;

/** Center-crops the photo to a square and scales it to 256×256 JPEG, so uploads stay small whatever the camera. */
async function toAvatarJpeg(file: File) {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SIZE;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff"; // transparent PNGs would otherwise turn black in JPEG
  ctx.fillRect(0, 0, SIZE, SIZE);
  ctx.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, SIZE, SIZE);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.88));
  if (!blob) throw new Error("encode failed");
  return blob;
}

export function AvatarForm({ user }: { user: { id: string; displayName: string; email: string; avatarUrl: string | null } }) {
  const t = useTranslations("settings.profile");
  const input = useRef<HTMLInputElement>(null);
  const [pending, start] = useTransition();
  /** The photo just uploaded, shown until the page re-renders with it. */
  const [preview, setPreview] = useState<string | null>(null);
  useEffect(() => () => void (preview && URL.revokeObjectURL(preview)), [preview]);

  const upload = (file: File) =>
    start(async () => {
      let blob: Blob;
      try {
        blob = await toAvatarJpeg(file);
      } catch {
        toast.error(t("unreadable"));
        return;
      }
      const form = new FormData();
      form.set("avatar", blob, "avatar.jpg");
      const r = await updateAvatarAction(form);
      if (r.ok) {
        // Keep showing the local copy, so the initials don't flash while the new photo loads.
        setPreview(URL.createObjectURL(blob));
        toast.success(t("updated"));
      } else toast.error(r.error);
    });

  const remove = () =>
    start(async () => {
      const r = await removeAvatarAction();
      if (r.ok) {
        setPreview(null);
        toast.success(t("removed"));
      }
      else toast.error(r.error);
    });

  return (
    <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
      <UserAvatar
        name={user.displayName}
        avatarUrl={preview ?? user.avatarUrl}
        size="xl"
        fallbackClassName="bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
      />
      <div className="min-w-0 space-y-2">
        <div>
          <p className="font-medium">{user.displayName}</p>
          <p className="text-sm text-muted-foreground">{user.email}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <input
            ref={input}
            type="file"
            accept="image/*"
            className="sr-only"
            tabIndex={-1}
            aria-hidden
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) upload(file);
            }}
          />
          <Button type="button" variant="outline" size="sm" disabled={pending} onClick={() => input.current?.click()}>
            {pending ? <Loader2 className="animate-spin" /> : <Camera />}
            {user.avatarUrl ? t("change") : t("upload")}
          </Button>
          {user.avatarUrl && (
            <Button type="button" variant="ghost" size="sm" disabled={pending} onClick={remove}>
              <Trash2 /> {t("remove")}
            </Button>
          )}
        </div>
        <p className="text-xs text-muted-foreground">{t("hint")}</p>
      </div>
    </div>
  );
}
