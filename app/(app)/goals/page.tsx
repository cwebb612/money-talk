import { requirePageUser } from "../../../lib/auth/currentUser";
import { findGoals, loadGoalAccounts } from "../../../lib/db/goalQueries";
import { allHistoryValues } from "../../../lib/db/historyQueries";
import { todayString } from "../../../lib/utils/filters";
import GoalsClient from "../../../components/goals/GoalsClient";

export const dynamic = "force-dynamic";

export default async function GoalsPage() {
  await requirePageUser();

  const [goals, accounts, historyEntries] = await Promise.all([findGoals(), loadGoalAccounts(), allHistoryValues()]);

  return (
    <GoalsClient
      goals={goals}
      accounts={accounts.sort((a, b) => (a.name ?? "").localeCompare(b.name ?? ""))}
      historyEntries={historyEntries}
      today={todayString()}
    />
  );
}
