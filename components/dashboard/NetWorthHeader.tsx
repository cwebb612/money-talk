import { formatDate } from "../../lib/utils/format";
import { formatUSD } from "../../lib/utils/money";

interface NetWorthHeaderProps {
  value: number;
  updatedAt: string;
}

export default function NetWorthHeader({ value, updatedAt }: NetWorthHeaderProps) {
  return (
    <div>
      <p className="text-sm font-medium text-muted">Net worth</p>
      <p className="mt-1 text-3xl tablet:text-4xl font-semibold tracking-tight tabular-nums text-accent">{formatUSD(value)}</p>
      <p className="mt-1.5 text-xs text-muted">Last updated {formatDate(updatedAt)}</p>
    </div>
  );
}
