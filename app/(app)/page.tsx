import { cookies } from "next/headers";
import Link from "next/link";
import { verifyToken } from "../../lib/auth/session";
import connect from "../../lib/db/mongodb";
import Account from "../../lib/db/models/account";
import HistoryEntry from "../../lib/db/models/historyEntry";
import { findNotes } from "../../lib/db/noteQueries";
import { findGoals } from "../../lib/db/goalQueries";
import { todayString } from "../../lib/utils/filters";
import DashboardClient from "../../components/dashboard/DashboardClient";
import { buttonClass } from "../../components/ui/Button";
import Card from "../../components/ui/Card";
import { PageContainer } from "../../components/ui/DashboardGrid";

async function getDashboardData() {
  await connect();

  const [accounts, historyEntries, notes, goals] = await Promise.all([
    Account.find().sort({ type: 1 }).lean(),
    HistoryEntry.find().sort({ recordedAt: 1 }).lean(),
    findNotes({ datedOnly: true }),
    findGoals({ dashboardOnly: true }),
  ]);

  const lastUpdated =
    historyEntries.length > 0
      ? historyEntries[historyEntries.length - 1].date
      : new Date().toLocaleDateString("en-CA");

  const accountLastUpdated = new Map<string, string>();
  for (const entry of historyEntries) {
    accountLastUpdated.set(entry.accountId.toString(), entry.date);
  }

  return {
    accounts: accounts.map((a) => ({
      _id: a._id.toString(),
      name: a.name,
      type: a.type,
      institutionUrl: a.institutionUrl ?? null,
      balance: a.balance ?? null,
      holdings: (a.holdings ?? []).map((h) => ({
        ticker: h.ticker,
        quantity: h.quantity,
        pricePerUnit: h.pricePerUnit,
      })),
      currentValue: a.currentValue,
      createdAt: a.createdAt instanceof Date ? a.createdAt.toISOString() : String(a.createdAt),
      updatedAt: a.updatedAt instanceof Date ? a.updatedAt.toISOString() : String(a.updatedAt),
      lastUpdated: accountLastUpdated.get(a._id.toString()) ?? null,
    })),
    historyEntries: historyEntries.map((act) => ({
      accountId: act.accountId.toString(),
      date: act.date,
      value: act.value,
    })),
    lastUpdated,
    notes,
    goals,
  };
}

export default async function DashboardPage() {
  const cookieStore = await cookies();
  const token = cookieStore.get("token")?.value;
  const payload = token ? await verifyToken(token) : null;

  if (!payload?.userId) return null;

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
