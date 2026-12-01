import BreakdownCard from "../charts/BreakdownCard";
import { AccountSummary } from "../accounts/accountTypes";

export default function AssetPieChart({ accounts }: { accounts: AccountSummary[] }) {
  const data = accounts
    .filter((a) => a.type !== "liability" && a.currentValue > 0)
    .map((a) => ({ name: a.name, value: a.currentValue }))
    .sort((a, b) => b.value - a.value);

  return <BreakdownCard title="Asset Breakdown" data={data} />;
}
