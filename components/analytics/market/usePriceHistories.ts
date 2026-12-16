"use client";

import { useEffect, useState } from "react";
import { PriceHistory } from "../../../lib/types/market";

export type PriceLoad =
  | { status: "loading" }
  | { status: "ready"; history: PriceHistory }
  | { status: "error"; message: string };

const LOADING: PriceLoad = { status: "loading" };
const requests = new Map<string, Promise<PriceHistory>>();

function requestKey(ticker: string, from?: string): string {
  return `${ticker}|${from ?? ""}`;
}

async function request(ticker: string, from?: string): Promise<PriceHistory> {
  const query = from ? `?from=${from}` : "";
  const response = await fetch(`/api/market/history/${encodeURIComponent(ticker)}${query}`);
  const body = await response.json().catch(() => null);
  if (!response.ok) throw new Error(body?.error ?? `Prices for ${ticker} are not available now.`);
  return body as PriceHistory;
}

function load(ticker: string, from?: string): Promise<PriceHistory> {
  const key = requestKey(ticker, from);
  let pending = requests.get(key);
  if (!pending) {
    pending = request(ticker, from);
    requests.set(key, pending);
    pending.catch(() => requests.delete(key));
  }
  return pending;
}

export function usePriceHistories(tickers: string[], from?: string): Record<string, PriceLoad> {
  const [results, setResults] = useState<Record<string, PriceLoad>>({});
  const tickerList = tickers.join(",");

  useEffect(() => {
    let active = true;
    for (const ticker of tickerList ? tickerList.split(",") : []) {
      const key = requestKey(ticker, from);
      load(ticker, from).then(
        (history) => {
          if (active) setResults((current) => ({ ...current, [key]: { status: "ready", history } }));
        },
        (error: Error) => {
          if (active) setResults((current) => ({ ...current, [key]: { status: "error", message: error.message } }));
        }
      );
    }
    return () => {
      active = false;
    };
  }, [tickerList, from]);

  return Object.fromEntries(tickers.map((ticker) => [ticker, results[requestKey(ticker, from)] ?? LOADING]));
}
