import { AccountType } from "../../lib/db/models/account";

export interface AccountSummary {
  _id: string;
  name: string;
  type: AccountType;
  currentValue: number;
  lastUpdated?: string | null;
}

export const ACCOUNT_TYPE_LABELS: Record<AccountType, string> = {
  cash: "Cash",
  investment: "Investment",
  liability: "Liability",
};

export const ACCOUNT_TYPE_OPTIONS = (Object.keys(ACCOUNT_TYPE_LABELS) as AccountType[]).map((value) => ({
  value,
  label: ACCOUNT_TYPE_LABELS[value],
}));
