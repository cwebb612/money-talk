"use client";

import AccountRow from "../accounts/AccountRow";
import { AccountSummary } from "../accounts/accountTypes";
import Card, { CardHeader, CardTitle } from "../ui/Card";
import { formatUSD } from "../../lib/utils/money";

interface AccountBreakdownProps {
  accounts: AccountSummary[];
  checked: Set<string>;
  onToggle: (id: string) => void;
}

export default function AccountBreakdown({ accounts, checked, onToggle }: AccountBreakdownProps) {
  const assets = accounts.filter((a) => a.type !== "liability");
  const liabilities = accounts.filter((a) => a.type === "liability");

  const assetTotal = assets
    .filter((a) => checked.has(a._id))
    .reduce((sum, a) => sum + a.currentValue, 0);
  const liabilityTotal = liabilities
    .filter((a) => checked.has(a._id))
    .reduce((sum, a) => sum + a.currentValue, 0);

  return (
    <div className="grid grid-cols-1 desktop:grid-cols-2 gap-6 items-start">
      <Section title="Assets" total={assetTotal} accounts={assets} checked={checked} onToggle={onToggle} />
      {liabilities.length > 0 && (
        <Section title="Liabilities" total={liabilityTotal} accounts={liabilities} checked={checked} onToggle={onToggle} />
      )}
    </div>
  );
}

function Section({
  title,
  total,
  accounts,
  checked,
  onToggle,
}: {
  title: string;
  total: number;
  accounts: AccountSummary[];
  checked: Set<string>;
  onToggle: (id: string) => void;
}) {
  return (
    <Card padded={false}>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <span className="text-base font-semibold tabular-nums">{formatUSD(total)}</span>
      </CardHeader>
      {accounts.length === 0 ? (
        <p className="px-5 tablet:px-6 py-4 text-sm text-muted">No {title.toLowerCase()} yet</p>
      ) : (
        <div className="divide-y divide-border">
          {accounts.map((account) => (
            <AccountRow
              key={account._id}
              account={account}
              checked={checked.has(account._id)}
              onToggle={() => onToggle(account._id)}
            />
          ))}
        </div>
      )}
    </Card>
  );
}
