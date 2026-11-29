import type { Metadata } from "next";
import { asc } from "drizzle-orm";
import { getTranslations } from "next-intl/server";
import { banks } from "@/lib/db/schema";
import { translateError } from "@/i18n/errors";
import { getBankConnections, getSetupProposals } from "@/lib/bank-sync";
import { isoDate } from "@/lib/domain/bank-sync";
import { getMembers } from "@/lib/households";
import { getVisibleAccounts } from "@/lib/queries";
import { requireContext } from "@/lib/server/auth";
import { getBankSyncProvider } from "@/lib/services/bank-sync";
import { toAccountRef } from "@/components/accounts/account-ref";
import { BankConnections } from "@/components/bank-sync/bank-connections";
import type { SetupData } from "@/components/bank-sync/setup-dialog";
import { PageHeader } from "@/components/page-header";
import { AccountsView } from "./accounts-view";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("accounts");
  return { title: t("title") };
}

export default async function AccountsPage({ searchParams }: { searchParams: Promise<{ setup?: string; error?: string }> }) {
  const { db, user, household } = await requireContext();
  const [t, te, params] = await Promise.all([getTranslations("accounts"), getTranslations("errors"), searchParams]);
  const now = new Date();
  const [accounts, members, bankList, connections] = await Promise.all([
    getVisibleAccounts(db, household.id, user.id, { includeArchived: true }),
    getMembers(db, household.id),
    db.select().from(banks).orderBy(asc(banks.name)),
    getBankConnections(db, household.id, now),
  ]);
  const sortedBanks = [...bankList.filter((b) => b.id !== "other"), ...bankList.filter((b) => b.id === "other")];
  const colors = Object.fromEntries(bankList.map((b) => [b.id, b.color]));
  const setups: Record<string, SetupData> = {};
  for (const c of connections) {
    if (c.createdBy === user.id && c.status === "active") setups[c.id] = await getSetupProposals(db, household.id, c, now);
  }
  const syncedAccountIds = connections.flatMap((c) => (c.status === "active" ? c.accounts.flatMap((a) => (a.accountId && a.syncFrom ? [a.accountId] : [])) : []));

  return (
    <>
      <PageHeader title={t("title")} description={t("description")} />
      <AccountsView
        accounts={accounts.map((a) => ({
          id: a.id,
          name: a.name,
          bankId: a.bankId,
          bankName: a.bankName,
          bankColor: a.bankColor,
          ibanLast4: a.ibanLast4,
          type: a.type,
          isPrivate: a.isPrivate,
          isShared: a.isShared,
          archived: a.archivedAt !== null,
          owners: a.owners,
          balanceCents: a.balanceCents,
          balanceDate: a.balanceDate,
          currency: a.currency,
        }))}
        banks={sortedBanks.map(({ id, name, color, country }) => ({ id, name, color, country }))}
        members={members.map(({ id, displayName }) => ({ id, displayName }))}
        currentUserId={user.id}
        syncedAccountIds={syncedAccountIds}
        bankConnections={
          <BankConnections
            connections={connections.map((c) => ({
              ...c,
              bankColor: colors[c.bankId] ?? "#64748b",
              accounts: c.accounts.map((a) => ({ id: a.id, name: a.name, ibanLast4: a.ibanLast4, accountId: a.accountId, syncFrom: a.syncFrom, lastBalanceCents: a.lastBalanceCents })),
            }))}
            accounts={accounts.filter((a) => a.archivedAt === null).map((a) => ({ id: a.id, ...toAccountRef(a) }))}
            setups={setups}
            userId={user.id}
            today={isoDate(now)}
            now={now}
            openSetupId={params.setup ?? null}
            error={params.error ? translateError(te, params.error) : null}
            mocked={getBankSyncProvider().id === "mock"}
          />
        }
      />
    </>
  );
}
