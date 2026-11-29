import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { listAgreements } from "@/lib/agreements";
import { getCategories } from "@/lib/queries";
import { requireContext } from "@/lib/server/auth";
import { AgreementsView } from "@/components/agreements/agreements-view";
import { PageHeader } from "@/components/page-header";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("agreements");
  return { title: t("title") };
}

export default async function AgreementsPage() {
  const { db, household } = await requireContext();
  const [locale, t] = await Promise.all([getLocale(), getTranslations("agreements")]);
  const [agreements, categories] = await Promise.all([listAgreements(db, household.id, locale), getCategories(db, household.id, locale)]);

  return (
    <>
      <PageHeader title={t("title")} description={t("description")} />
      <AgreementsView agreements={agreements} categories={categories.filter((c) => c.kind !== "transfer")} />
    </>
  );
}
