"use client";

import Badge from "../ui/Badge";
import Card from "../ui/Card";
import ExternalLink from "../ui/ExternalLink";
import NetWorthChart from "../dashboard/NetWorthChart";
import LastUpdated from "./LastUpdated";
import { ACCOUNT_TYPE_LABELS } from "./accountTypes";
import { AccountType } from "../../lib/db/models/account";
import { formatUSD } from "../../lib/utils/money";
import { NoteDTO } from "../../lib/utils/notes";
import { isHttpUrl } from "../../lib/utils/url";

interface AccountDoc {
  _id: string;
  userId: string;
  name: string;
  type: AccountType;
  institutionUrl?: string;
  notes?: string;
  balance?: number;
  holdings: { ticker: string; quantity: number; pricePerUnit: number }[];
  currentValue: number;
}

interface AccountDetailProps {
  account: AccountDoc;
  lastUpdated: string | null;
  chartData: { date: string; value: number }[];
  notes: NoteDTO[];
  onNotesChanged: () => void;
}

export default function AccountDetail({ account, lastUpdated, chartData, notes, onNotesChanged }: AccountDetailProps) {
  return (
    <Card>
      <div className="mb-5 flex flex-wrap items-start justify-between gap-4 border-b border-border pb-5">
        <div className="min-w-0">
          <h1 className="mb-1.5 text-xl font-semibold tracking-tight">{account.name}</h1>
          <Badge>{ACCOUNT_TYPE_LABELS[account.type]}</Badge>
          {account.notes && <p className="mt-3 text-sm text-muted">{account.notes}</p>}
        </div>
        <div className="flex flex-col items-end gap-1 ml-auto">
          <p className="text-2xl font-semibold tracking-tight tabular-nums text-accent">{formatUSD(account.currentValue)}</p>
          <LastUpdated date={lastUpdated} />
          {isHttpUrl(account.institutionUrl) && (
            <ExternalLink href={account.institutionUrl} className="mt-1 text-sm">
              Go To Account
            </ExternalLink>
          )}
        </div>
      </div>
      <NetWorthChart
        data={chartData}
        label="Value"
        notes={notes}
        onNotesChanged={onNotesChanged}
        noteAccountId={account._id}
      />
    </Card>
  );
}
