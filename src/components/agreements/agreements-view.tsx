"use client";

import { useEffect, useState, useTransition } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { Handshake, Loader2, MoreHorizontal, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { deleteAgreementAction, saveAgreementAction } from "@/lib/actions/agreements";
import { CategoryLabel } from "@/components/transactions/category-label";
import { CategoryPicker, type CategoryOption } from "@/components/transactions/category-picker";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { UserAvatar } from "@/components/users/user-avatar";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

export type AgreementItem = {
  id: string;
  title: string;
  body: string;
  category: { id: string; name: string; icon: string; color: string } | null;
  createdBy: string | null;
  createdByName: string | null;
  updatedBy: string | null;
  updatedByName: string | null;
  createdAt: Date;
  updatedAt: Date;
};

/** The household's agreements: everyone can add, edit and delete any of them. */
export function AgreementsView({ agreements, categories }: { agreements: AgreementItem[]; categories: CategoryOption[] }) {
  const t = useTranslations("agreements");
  const [editing, setEditing] = useState<{ key: number; agreement: AgreementItem | null } | null>(null);
  const [deleting, setDeleting] = useState<AgreementItem | null>(null);
  const highlighted = useHashTarget();
  const open = (agreement: AgreementItem | null) => setEditing((e) => ({ key: (e?.key ?? 0) + 1, agreement }));

  return (
    <div className="space-y-4">
      {agreements.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
            <Handshake className="size-10 text-muted-foreground" />
            <p className="font-medium">{t("empty.title")}</p>
            <p className="max-w-md text-sm text-muted-foreground">{t("empty.description")}</p>
            <Button onClick={() => open(null)}>
              <Plus /> {t("add")}
            </Button>
          </CardContent>
        </Card>
      ) : (
        <>
          <ul className="grid gap-4 md:grid-cols-2">
            {agreements.map((a) => (
              <li key={a.id}>
                <AgreementCard agreement={a} highlighted={highlighted === `agreement-${a.id}`} onEdit={() => open(a)} onDelete={() => setDeleting(a)} />
              </li>
            ))}
          </ul>
          <Button variant="outline" onClick={() => open(null)}>
            <Plus /> {t("add")}
          </Button>
        </>
      )}

      {editing && (
        <AgreementDialog key={editing.key} agreement={editing.agreement} categories={categories} onOpenChange={(o) => !o && setEditing(null)} />
      )}
      {deleting && <DeleteDialog agreement={deleting} onOpenChange={(o) => !o && setDeleting(null)} />}
    </div>
  );
}

/** The URL hash, kept in sync on soft navigations too (where the CSS :target selector doesn't update). */
function useHashTarget() {
  const [hash, setHash] = useState<string | null>(null);
  useEffect(() => {
    const sync = () => {
      const id = decodeURIComponent(window.location.hash.slice(1));
      setHash(id || null);
      if (id) document.getElementById(id)?.scrollIntoView({ block: "center" });
    };
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);
  return hash;
}

function AgreementCard({ agreement: a, highlighted, onEdit, onDelete }: { agreement: AgreementItem; highlighted: boolean; onEdit: () => void; onDelete: () => void }) {
  const t = useTranslations("agreements");
  const tc = useTranslations("common");
  const format = useFormatter();
  const date = (d: Date) => format.dateTime(d, { dateStyle: "medium" });
  const name = (n: string | null) => n ?? t("card.formerMember");
  const edited = a.updatedAt.getTime() - a.createdAt.getTime() > 1000;

  return (
    // Linked from budgets and transactions as /agreements#agreement-<id>, so the target is highlighted.
    <Card id={`agreement-${a.id}`} className={cn("h-full scroll-mt-24 gap-3 py-4", highlighted && "ring-2 ring-sky-400")}>
      <CardContent className="flex h-full flex-col gap-3 px-4">
        <div className="flex items-start gap-2">
          <h2 className="min-w-0 flex-1 font-medium break-words">{a.title}</h2>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="-mt-1 -mr-2 size-8 shrink-0" aria-label={t("card.actions")}>
                <MoreHorizontal />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={onEdit}>
                <Pencil /> {tc("actions.edit")}
              </DropdownMenuItem>
              <DropdownMenuItem variant="destructive" onSelect={onDelete}>
                <Trash2 /> {tc("actions.delete")}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        {a.body && <p className="text-sm break-words whitespace-pre-line">{a.body}</p>}
        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-1">
          {a.category ? <CategoryLabel name={a.category.name} icon={a.category.icon} color={a.category.color} /> : <span />}
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <UserAvatar
              userId={edited ? a.updatedBy : a.createdBy}
              name={name(edited ? a.updatedByName : a.createdByName)}
              size="xs"
            />
            {edited
              ? t("card.edited", { name: name(a.updatedByName), date: date(a.updatedAt) })
              : t("card.added", { name: name(a.createdByName), date: date(a.createdAt) })}
          </p>
        </div>
      </CardContent>
    </Card>
  );
}

function AgreementDialog({
  agreement,
  categories,
  onOpenChange,
}: {
  agreement: AgreementItem | null;
  categories: CategoryOption[];
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations("agreements");
  const tc = useTranslations("common");
  const [title, setTitle] = useState(agreement?.title ?? "");
  const [body, setBody] = useState(agreement?.body ?? "");
  const [categoryId, setCategoryId] = useState<string | null>(agreement?.category?.id ?? null);
  const [pending, start] = useTransition();

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    start(async () => {
      const result = await saveAgreementAction(agreement?.id ?? null, { title, body, categoryId });
      if (!result.ok) return void toast.error(result.error);
      toast.success(t(agreement ? "toasts.updated" : "toasts.added"));
      onOpenChange(false);
    });
  };

  return (
    <Dialog open onOpenChange={(o) => !pending && onOpenChange(o)}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t(agreement ? "dialog.editTitle" : "dialog.addTitle")}</DialogTitle>
          <DialogDescription>{t("dialog.description")}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="agreement-title">{t("dialog.title")}</Label>
            <Input
              id="agreement-title"
              autoFocus
              required
              maxLength={120}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t("dialog.titlePlaceholder")}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="agreement-body">
              {t("dialog.body")} <span className="font-normal text-muted-foreground">{t("dialog.optional")}</span>
            </Label>
            <Textarea
              id="agreement-body"
              rows={4}
              maxLength={2000}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder={t("dialog.bodyPlaceholder")}
            />
          </div>
          <div className="space-y-2">
            <Label>
              {t("dialog.category")} <span className="font-normal text-muted-foreground">{t("dialog.optional")}</span>
            </Label>
            <div>
              <CategoryPicker
                categories={categories}
                value={categoryId}
                onChange={setCategoryId}
                allowNone
                variant="outline"
                placeholder={t("dialog.noCategory")}
                className="h-9"
              />
            </div>
            <p className="text-xs text-muted-foreground">{t("dialog.categoryHint")}</p>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={pending}>
              {tc("actions.cancel")}
            </Button>
            <Button type="submit" disabled={pending || !title.trim()}>
              {pending && <Loader2 className="animate-spin" />} {tc("actions.save")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function DeleteDialog({ agreement, onOpenChange }: { agreement: AgreementItem; onOpenChange: (open: boolean) => void }) {
  const t = useTranslations("agreements");
  const tc = useTranslations("common");
  const [pending, start] = useTransition();
  const remove = () =>
    start(async () => {
      const result = await deleteAgreementAction(agreement.id);
      if (!result.ok) return void toast.error(result.error);
      toast.success(t("toasts.deleted"));
      onOpenChange(false);
    });

  return (
    <Dialog open onOpenChange={(o) => !pending && onOpenChange(o)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("delete.title")}</DialogTitle>
          <DialogDescription>{t("delete.description", { title: agreement.title })}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={pending}>
            {tc("actions.cancel")}
          </Button>
          <Button variant="destructive" onClick={remove} disabled={pending}>
            {pending && <Loader2 className="animate-spin" />} {tc("actions.delete")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
