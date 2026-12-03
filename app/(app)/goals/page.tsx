import connect from "../../../lib/db/mongodb";
import { requirePageUser } from "../../../lib/auth/currentUser";
import HistoryEntry from "../../../lib/db/models/historyEntry";
import { findGoals, loadGoalAccounts } from "../../../lib/db/goalQueries";
import { todayString } from "../../../lib/utils/filters";
import GoalsClient from "../../../components/goals/GoalsClient";

export const dynamic = "force-dynamic";

export default async function GoalsPage() {
  await requirePageUser();
  await connect();

  const [goals, accounts, historyEntries] = await Promise.all([
    findGoals(),
    loadGoalAccounts(),
    HistoryEntry.find({}, { accountId: 1, date: 1, value: 1 }).sort({ recordedAt: 1 }).lean(),
  ]);

  return (
    <GoalsClient
      goals={goals}
      accounts={accounts.sort((a, b) => (a.name ?? "").localeCompare(b.name ?? ""))}
      historyEntries={historyEntries.map((a) => ({ accountId: a.accountId.toString(), date: a.date, value: a.value }))}
      today={todayString()}
    />
  );
}
