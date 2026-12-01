"use client";

import { Pencil } from "lucide-react";
import Badge from "../ui/Badge";
import IconButton from "../ui/IconButton";
import { ACCOUNT_TYPE_LABELS } from "../accounts/accountTypes";
import { formatTooltipDate } from "../charts/chartFormat";
import { AccountType } from "../../lib/db/models/account";
import { formatUSD } from "../../lib/utils/money";
import { dateToTimestamp } from "../../lib/utils/monthWindow";

interface HistoryListItemProps {
  date: string;
  value: number;
  accountName?: string;
  accountType?: AccountType;
  onEdit: () => void;
}

export default function HistoryListItem({ date, value, accountName, accountType, onEdit }: HistoryListItemProps) {
  return (
    <div className="flex items-center justify-between gap-3 py-2.5">
      <div className="min-w-0">
        {accountName && (
          <p className="mb-0.5 flex items-center gap-2 text-sm font-medium">
            <span className="truncate">{accountName}</span>
            {accountType && <Badge>{ACCOUNT_TYPE_LABELS[accountType]}</Badge>}
          </p>
        )}
        <p className="text-xs text-muted">{formatTooltipDate(dateToTimestamp(date))}</p>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <p className="text-sm font-medium tabular-nums">{formatUSD(value)}</p>
        <IconButton label="Edit history entry" onClick={onEdit} className="-mr-2">
          <Pencil size={14} />
        </IconButton>
      </div>
    </div>
  );
}
