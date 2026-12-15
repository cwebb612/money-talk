export const ACCOUNT_TYPES = ["cash", "investment", "liability"] as const;
export type AccountType = (typeof ACCOUNT_TYPES)[number];

export interface Holding {
  ticker: string;
  quantity: number;
  pricePerUnit: number;
}
