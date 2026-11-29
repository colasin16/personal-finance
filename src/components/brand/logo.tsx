import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

/** Tiny version of the app icon: a dark tile with the brand-gradient rim and a wallet outline. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "flex size-7 shrink-0 items-center justify-center rounded-lg bg-brand-gradient p-[1.5px] shadow-[0_2px_10px_-2px_color-mix(in_oklch,var(--brand-via)_60%,transparent)]",
        className,
      )}
    >
      <span className="flex size-full items-center justify-center rounded-[calc(var(--radius-lg)-1.5px)] bg-[#160f2c]">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="size-4 text-white">
          <path d="M19 7V5a2 2 0 0 0-2-2H6a3 3 0 0 0 0 6h13a1 1 0 0 1 1 1v3" />
          <path d="M3 6v12a2 2 0 0 0 2 2h14a1 1 0 0 0 1-1v-3" />
          <path d="M16 12h4a1 1 0 0 1 1 1v2a1 1 0 0 1-1 1h-4a2 2 0 0 1 0-4Z" />
          <circle cx="17" cy="14" r=".75" fill="#fde68a" stroke="none" />
        </svg>
      </span>
    </span>
  );
}

export function Logo({ className, textClassName }: { className?: string; textClassName?: string }) {
  const t = useTranslations("common");
  return (
    <span className={cn("flex items-center gap-2 font-semibold tracking-tight", className)}>
      <LogoMark />
      <span className={textClassName}>{t("appName")}</span>
    </span>
  );
}
