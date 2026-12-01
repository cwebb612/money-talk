"use client";

import Link from "next/link";
import { Check } from "lucide-react";
import Badge from "../ui/Badge";
import LastUpdated from "./LastUpdated";
import { ACCOUNT_TYPE_LABELS } from "./accountTypes";
import { AccountType } from "../../lib/db/models/account";
import { formatUSD } from "../../lib/utils/money";

interface AccountRowProps {
  account: {
    _id: string;
    name: string;
    type: AccountType;
    currentValue: number;
    lastUpdated?: string | null;
  };
  checked: boolean;
  onToggle: () => void;
}

export default function AccountRow({ account, checked, onToggle }: AccountRowProps) {
  return (
    <Link
      href={`/accounts/${account._id}`}
      className="flex items-center gap-4 px-5 tablet:px-6 py-3.5 transition-colors hover:bg-subtle/50 focus-visible:-outline-offset-2"
    >
      <button
        type="button"
        role="checkbox"
        aria-checked={checked}
        aria-label={`${checked ? "Exclude" : "Include"} ${account.name} in totals`}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          onToggle();
        }}
        className="relative flex size-4 shrink-0 items-center justify-center rounded-sm border border-control transition-colors before:absolute before:-inset-2.5 aria-checked:border-primary aria-checked:bg-primary aria-checked:text-on-primary"
      >
        {checked && <Check size={12} strokeWidth={3} />}
      </button>

      <div className={`flex min-w-0 flex-1 items-center justify-between gap-4 ${checked ? "" : "opacity-50"}`}>
        <div className="min-w-0">
          <p className="mb-1 truncate text-sm font-medium">{account.name}</p>
          <Badge>{ACCOUNT_TYPE_LABELS[account.type]}</Badge>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          <p className="text-sm font-semibold tabular-nums">{formatUSD(account.currentValue)}</p>
          <LastUpdated date={account.lastUpdated} />
        </div>
      </div>
    </Link>
  );
}
