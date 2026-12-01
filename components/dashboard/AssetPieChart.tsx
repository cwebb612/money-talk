import BreakdownCard from "../charts/BreakdownCard";
import { AccountDoc } from "./AccountBreakdown";

export default function AssetPieChart({ accounts }: { accounts: AccountDoc[] }) {
  const data = accounts
    .filter((a) => a.type !== "liability" && a.currentValue > 0)
    .map((a) => ({ name: a.name, value: a.currentValue }))
    .sort((a, b) => b.value - a.value);

  return <BreakdownCard title="Asset Breakdown" data={data} />;
}
