"use client";

import { useOptimistic, useState, useTransition } from "react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { setCategoryAction, type RuleInput } from "@/lib/actions/transactions";
import type { AgreementSummary } from "@/components/agreements/agreement-callout";
import { Button } from "@/components/ui/button";
import { CategoryPicker, type CategoryOption } from "./category-picker";
import { RuleDialog } from "./rule-dialog";
import { TransactionDetail } from "./transaction-detail";
import type { TxItem } from "./tx-item";
import { DETAIL_PARAM } from "./tx-item";

/**
 * State and actions shared by every transaction list view (table, mobile cards):
 * selection, optimistic category changes, the bulk action bar and the detail/rule dialogs.
 * `rows` come from the server; `append` adds batches loaded on the client (infinite scroll), which are kept
 * in sync locally because a server refresh only re-renders the first batch.
 */
export function useTransactionList(rows: TxItem[], categories: CategoryOption[], linkedDetail?: TxItem | null, agreements: AgreementSummary[] = []) {
  const t = useTranslations("transactions.table");
  const urlDetailId = useSearchParams().get(DETAIL_PARAM);
  const [loaded, setLoaded] = useState<TxItem[]>([]);
  const serverIds = new Set(rows.map((r) => r.id));
  // A refresh can shift rows into the first batch that were already loaded; show them once.
  const all = [...rows, ...loaded.filter((r) => !serverIds.has(r.id))];
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [rule, setRule] = useState<Partial<RuleInput> | null>(null);
  // The open transaction lives in the URL (`?tx=`) so it can be shared; `tx` keeps the row it was opened from.
  const [detail, setDetailState] = useState<{ id: string; tx?: TxItem } | null>(urlDetailId ? { id: urlDetailId } : null);
  const [seenUrlDetailId, setSeenUrlDetailId] = useState(urlDetailId);
  if (urlDetailId !== seenUrlDetailId) {
    // Navigated to a URL with another `?tx=` (e.g. a linked transfer) while this list stayed mounted.
    setSeenUrlDetailId(urlDetailId);
    setDetailState(urlDetailId ? { id: urlDetailId } : null);
  }
  const setDetail = (tx: TxItem | null) => {
    setDetailState(tx && { id: tx.id, tx });
    const url = new URL(window.location.href);
    if (tx) url.searchParams.set(DETAIL_PARAM, tx.id);
    else url.searchParams.delete(DETAIL_PARAM);
    // Without a navigation: the server doesn't need to re-render just because the dialog opened.
    window.history.replaceState(null, "", url);
  };
  const [pending, start] = useTransition();
  const [optimistic, setOptimistic] = useOptimistic(
    all,
    (state, update: { ids: string[]; categoryId: string | null }) =>
      state.map((r) =>
        update.ids.includes(r.id)
          ? {
              ...r,
              categoryId: update.categoryId,
              categorizedBy: "user",
              flagged: false,
            }
          : r,
      ),
  );
  const catBy = new Map(categories.map((c) => [c.id, c]));
  // Resolve the open transaction against the live rows so prev/next and its data stay current.
  const index = detail ? optimistic.findIndex((r) => r.id === detail.id) : -1;
  const current =
    index >= 0
      ? optimistic[index]
      : detail && linkedDetail?.id === detail.id
        ? linkedDetail
        : (detail?.tx ?? null);

  const setCategory = (ids: string[], categoryId: string | null) =>
    start(async () => {
      setOptimistic({ ids, categoryId });
      const result = await setCategoryAction(ids, categoryId);
      if (!result.ok) return void toast.error(result.error);
      setLoaded((prev) =>
        prev.map((r) =>
          ids.includes(r.id) ? { ...r, categoryId, categorizedBy: "user", flagged: false } : r,
        ),
      );
      setSelected(new Set());
      const source = all.find((r) => r.id === ids[0]);
      const merchant = source?.merchant;
      const category = categoryId ? catBy.get(categoryId) : null;
      if (ids.length === 1 && merchant && category) {
        toast.success(t("categorizedAs", { category: category.name }), {
          description: t("suggestRule", { merchant, category: category.name }),
          action: {
            label: t("createRule"),
            onClick: () =>
              setRule({
                matchType: "merchant",
                pattern: merchant,
                categoryId: category.id,
              }),
          },
          duration: 8000,
        });
      } else {
        toast.success(t("updated", { count: result.data.updated }));
      }
    });

  const allSelected =
    optimistic.length > 0 && optimistic.every((r) => selected.has(r.id));
  const toggle = (id: string, on: boolean) => {
    const next = new Set(selected);
    if (on) next.add(id);
    else next.delete(id);
    setSelected(next);
  };
  const selectAll = (on: boolean) =>
    setSelected(on ? new Set(optimistic.map((r) => r.id)) : new Set());

  const bulkBar = selected.size > 0 && (
    <div className="fixed inset-x-4 bottom-[calc(1rem+env(safe-area-inset-bottom))] z-20 flex flex-wrap items-center gap-3 rounded-xl border bg-background p-2 pl-4 shadow-lg animate-in fade-in slide-in-from-bottom-4 md:sticky md:inset-x-auto md:top-16 md:bottom-auto md:z-10 md:mb-3 md:shadow-md md:animate-none">
      <span className="text-sm font-medium">
        {t("selected", { count: selected.size })}
      </span>
      {/* Mobile: count and Clear on top, actions on their own row; from md everything sits on one row. */}
      <div className="order-2 flex w-full items-center gap-2 md:order-none md:contents">
        <CategoryPicker
          categories={categories}
          value={null}
          onChange={(categoryId) => setCategory([...selected], categoryId)}
          placeholder={t("setCategory")}
          variant="outline"
          allowNone
          disabled={pending}
        />
        {pending && <Loader2 className="size-4 animate-spin" />}
      </div>
      <Button
        variant="ghost"
        size="sm"
        className="order-1 ml-auto md:order-none"
        onClick={() => setSelected(new Set())}
      >
        <X /> {t("clear")}
      </Button>
    </div>
  );

  const dialogs = (
    <>
      {rule && (
        <RuleDialog
          open
          onOpenChange={(o) => !o && setRule(null)}
          categories={categories}
          initial={rule}
        />
      )}
      {current && (
        <TransactionDetail
          tx={current}
          category={
            current.categoryId ? catBy.get(current.categoryId) : undefined
          }
          categories={categories}
          agreements={current.categoryId ? agreements.filter((a) => a.categoryId === current.categoryId) : []}
          onClose={() => setDetail(null)}
          onPrevious={index > 0 ? () => setDetail(optimistic[index - 1]) : undefined}
          onNext={
            index >= 0 && index < optimistic.length - 1
              ? () => setDetail(optimistic[index + 1])
              : undefined
          }
          onCreateRule={() => {
            setRule({
              matchType: "merchant",
              pattern: current.merchant ?? current.descriptionRaw,
              categoryId: current.categoryId ?? undefined,
            });
            setDetail(null);
          }}
        />
      )}
    </>
  );

  const append = (more: TxItem[]) =>
    setLoaded((prev) => {
      const seen = new Set([...rows, ...prev].map((r) => r.id));
      return [...prev, ...more.filter((r) => !seen.has(r.id))];
    });

  return {
    rows: optimistic,
    serverCount: rows.length,
    append,
    selected,
    allSelected,
    toggle,
    selectAll,
    setCategory,
    openDetail: setDetail,
    bulkBar,
    dialogs,
  };
}
