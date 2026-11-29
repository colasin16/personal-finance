"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { ArrowRight, Handshake } from "lucide-react";
import { cn } from "@/lib/utils";

/** What other pages need to show an agreement next to its category. */
export type AgreementSummary = { id: string; title: string; body: string; categoryId: string | null };

export const agreementHref = (id: string) => `/agreements#agreement-${id}`;

/** The agreements about one category, as a callout (budget editor, transaction detail). Renders nothing when there are none. */
export function AgreementCallout({ agreements, className }: { agreements: AgreementSummary[]; className?: string }) {
  const t = useTranslations("agreements.linked");
  if (agreements.length === 0) return null;
  return (
    <section className={cn("space-y-2 rounded-lg border border-sky-200 bg-sky-50/60 p-3 text-sm dark:border-sky-900 dark:bg-sky-950/30", className)}>
      <p className="flex items-center gap-1.5 text-xs font-medium text-sky-800 dark:text-sky-300">
        <Handshake className="size-3.5" /> {t("title")}
      </p>
      <ul className="space-y-2">
        {agreements.map((a) => (
          <li key={a.id}>
            <Link href={agreementHref(a.id)} className="font-medium hover:underline">
              {a.title}
            </Link>
            {a.body && <p className="line-clamp-3 text-xs whitespace-pre-line text-muted-foreground">{a.body}</p>}
          </li>
        ))}
      </ul>
      <Link href="/agreements" className="inline-flex items-center gap-1 text-xs font-medium text-sky-800 hover:underline dark:text-sky-300">
        {t("viewAll")} <ArrowRight className="size-3" />
      </Link>
    </section>
  );
}
