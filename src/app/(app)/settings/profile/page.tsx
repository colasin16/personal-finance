import type { Metadata } from "next";
import { eq } from "drizzle-orm";
import { getTranslations } from "next-intl/server";
import { avatarUrl } from "@/lib/avatars";
import { users } from "@/lib/db/schema";
import { requireContext } from "@/lib/server/auth";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { AvatarForm } from "./avatar-form";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("settings");
  return { title: `${t("profile.title")} · ${t("title")}` };
}

export default async function ProfileSettingsPage() {
  const { db, user } = await requireContext();
  const t = await getTranslations("settings.profile");
  const [profile] = await db.select({ avatarUpdatedAt: users.avatarUpdatedAt }).from(users).where(eq(users.id, user.id));

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("title")}</CardTitle>
        <CardDescription>{t("description")}</CardDescription>
      </CardHeader>
      <CardContent>
        <AvatarForm
          user={{ id: user.id, displayName: user.displayName, email: user.email, avatarUrl: avatarUrl({ id: user.id, avatarUpdatedAt: profile?.avatarUpdatedAt ?? null }) }}
        />
      </CardContent>
    </Card>
  );
}
