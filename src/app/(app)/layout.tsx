import { cookies } from "next/headers";
import { avatarUrl } from "@/lib/avatars";
import { getMembers } from "@/lib/households";
import { getIssues } from "@/lib/queries";
import { requireContext } from "@/lib/server/auth";
import { serviceModes } from "@/lib/services/modes";
import { AppShell } from "@/components/shell/app-shell";
import { SIDEBAR_COOKIE, parseSidebarState } from "@/components/shell/sidebar-state";
import { AmountsVisibilityProvider } from "@/components/privacy/amounts-visibility";
import { PRIVACY_COOKIE, parseAmountsHidden } from "@/lib/privacy";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { db, user, household } = await requireContext();
  const [members, issues, cookieStore] = await Promise.all([getMembers(db, household.id), getIssues(db, household.id, user.id), cookies()]);
  return (
    <AmountsVisibilityProvider initialHidden={parseAmountsHidden(cookieStore.get(PRIVACY_COOKIE)?.value)}>
      <AppShell
        user={{ id: user.id, displayName: user.displayName, email: user.email }}
        household={{ name: household.name }}
        members={members.map((m) => ({ id: m.id, displayName: m.displayName, avatarUrl: avatarUrl(m) }))}
        issuesCount={issues.total}
        modes={serviceModes()}
        sidebar={parseSidebarState(cookieStore.get(SIDEBAR_COOKIE)?.value)}
      >
        {children}
      </AppShell>
    </AmountsVisibilityProvider>
  );
}
