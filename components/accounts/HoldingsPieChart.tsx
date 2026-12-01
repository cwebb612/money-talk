import BreakdownCard from "../charts/BreakdownCard";
import { Holding } from "./HoldingsEditor";

export default function HoldingsPieChart({ holdings }: { holdings: Holding[] }) {
  const data = holdings
    .filter((h) => h.quantity > 0 && h.pricePerUnit > 0)
    .map((h) => ({ name: h.ticker, value: h.quantity * h.pricePerUnit }));

  return <BreakdownCard title="Holdings Breakdown" data={data} />;
}
