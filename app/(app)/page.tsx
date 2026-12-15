import Link from "next/link";
import { requirePageUser } from "../../lib/auth/currentUser";
import { listAccounts } from "../../lib/db/accountQueries";
import { allHistoryValues } from "../../lib/db/historyQueries";
import { findNotes } from "../../lib/db/noteQueries";
import { findGoals } from "../../lib/db/goalQueries";
import { todayString } from "../../lib/utils/filters";
import DashboardClient from "../../components/dashboard/DashboardClient";
import { buttonClass } from "../../components/ui/Button";
import Card from "../../components/ui/Card";
import { PageContainer } from "../../components/ui/DashboardGrid";

async function getDashboardData() {
  const [accounts, historyEntries, notes, goals] = await Promise.all([
    listAccounts(),
    allHistoryValues(),
    findNotes({ datedOnly: true }),
    findGoals({ dashboardOnly: true }),
  ]);

  const lastUpdated = historyEntries.length > 0 ? historyEntries[historyEntries.length - 1].date : todayString();

  return { accounts, historyEntries, lastUpdated, notes, goals };
}

export default async function DashboardPage() {
  await requirePageUser();

  const { accounts, historyEntries, lastUpdated, notes, goals } = await getDashboardData();

  return (
    <PageContainer>
      {accounts.length === 0 ? (
        <Card className="py-16 text-center">
          <p className="mb-5 text-sm text-muted">No accounts yet. Add your first account to start tracking.</p>
          <Link href="/accounts/new" className={buttonClass()}>
            Add Account
          </Link>
        </Card>
      ) : (
        <DashboardClient
          accounts={accounts}
          historyEntries={historyEntries}
          notes={notes}
          goals={goals}
          today={todayString()}
          updatedAt={lastUpdated}
        />
      )}
    </PageContainer>
  );
}
