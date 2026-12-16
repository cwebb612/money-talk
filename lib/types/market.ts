export interface DailyClose {
  date: string;
  close: number;
}

export interface DividendPayment {
  date: string;
  amount: number;
}

export interface PriceSeries {
  closes: DailyClose[];
  dividends: DividendPayment[];
}

export interface PriceHistory extends PriceSeries {
  ticker: string;
  name: string;
  currency: string;
}

export const MARKET_CURRENCY = "USD";
