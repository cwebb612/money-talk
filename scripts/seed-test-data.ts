/**
 * Seed script — development and QA use ONLY.
 *
 * Deletes ALL accounts and history records, then inserts synthetic data
 * from Jan 2020 to today (one snapshot on the 1st of each month, plus one
 * for today, × 8 accounts).
 *
 * NEVER run this against a production database. See CLAUDE.md for details.
 *
 * Usage:
 *   npx tsx scripts/seed-test-data.ts --confirm
 */

import { readFileSync, existsSync } from "fs";
import { join } from "path";
import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import * as schema from "../lib/db/schema";
import { accounts, historyEntries } from "../lib/db/schema";
import { todayString } from "../lib/utils/filters";

// ─── Load .env ────────────────────────────────────────────────────────────────

function loadEnvFile(): void {
  const envPath = join(process.cwd(), ".env");
  if (!existsSync(envPath)) return;
  for (const line of readFileSync(envPath, "utf-8").split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq < 1) continue;
    const key = trimmed.slice(0, eq).trim();
    const raw = trimmed
      .slice(eq + 1)
      .trim()
      .replace(/^["']|["']$/g, "");
    if (!process.env[key]) process.env[key] = raw;
  }
}

loadEnvFile();

// ─── Safety gate ─────────────────────────────────────────────────────────────

function maskUrl(url: string): string {
  return url.replace(/\/\/([^:/@]+):[^@]*@/, "//$1:****@");
}

if (!process.argv.includes("--confirm")) {
  const url = process.env.DATABASE_URL ? maskUrl(process.env.DATABASE_URL) : "(not set)";
  console.error(`
╔══════════════════════════════════════════════════════════════╗
║       ⚠  DESTRUCTIVE OPERATION — READ CAREFULLY  ⚠          ║
╚══════════════════════════════════════════════════════════════╝

This script PERMANENTLY DELETES all accounts and history data,
then replaces them with synthetic test fixtures.

  DATABASE_URL: ${url}

If this is your production database, stop immediately.

Re-run with --confirm only against a test or dev database:
  npx tsx scripts/seed-test-data.ts --confirm
`);
  process.exit(1);
}

// ─── Deterministic PRNG (LCG) ────────────────────────────────────────────────

class PRNG {
  private s: number;
  constructor(seed: number) {
    this.s = seed >>> 0;
  }
  next(): number {
    this.s = (Math.imul(this.s, 1664525) + 1013904223) >>> 0;
    return this.s / 0x100000000;
  }
  nextNormal(): number {
    const u1 = Math.max(this.next(), 1e-10);
    const u2 = this.next();
    return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
  }
}

const rng = new PRNG(42);

// ─── Market returns: Jan 2020 – Jun 2026, then simulated ─────────────────────
// Captures the COVID crash, 2020-2021 bull run, 2022 bear market, and subsequent recovery.

const KNOWN_MARKET_RETURNS = [
  // 2020 — COVID crash in Mar, strong recovery through year end
   0.020, -0.080, -0.130,  0.130,  0.050,  0.020,
   0.060,  0.070, -0.040, -0.030,  0.110,  0.050,
  // 2021 — broad bull market with a brief Sep dip
   0.030,  0.030,  0.040,  0.050,  0.020,  0.030,
   0.030,  0.030, -0.050,  0.070, -0.020,  0.040,
  // 2022 — rate-hike bear market
  -0.050, -0.030, -0.030, -0.090, -0.080, -0.050,
   0.090, -0.040, -0.090,  0.080,  0.050, -0.060,
  // 2023 — recovery, AI-driven momentum
   0.060, -0.030,  0.030,  0.020,  0.010,  0.060,
   0.030, -0.020, -0.050, -0.030,  0.090,  0.050,
  // 2024 — continued growth, brief Apr dip
   0.020,  0.050,  0.030, -0.040,  0.050,  0.040,
   0.010,  0.020,  0.020, -0.010,  0.060,  0.020,
  // 2025 — tariff shock in Mar-Apr, sharp May rebound
   0.030,  0.020, -0.060, -0.080,  0.120,  0.050,
   0.020,  0.030,  0.010,  0.020,  0.020,  0.020,
  // 2026 Jan–Jun
   0.050, -0.030,  0.040,  0.080, -0.030,  0.020,
];

// ─── Ticker simulation parameters ────────────────────────────────────────────

interface TickerParams {
  beta: number;        // sensitivity to the market return series
  extra: number;       // monthly alpha (extra return beyond market)
  vol: number;         // idiosyncratic monthly volatility (std dev)
  startPrice: number;
}

const TICKERS: Record<string, TickerParams> = {
  AAPL: { beta: 1.20, extra: 0.005, vol: 0.060, startPrice:  75.00 },
  MSFT: { beta: 1.10, extra: 0.006, vol: 0.050, startPrice: 158.00 },
  VTI:  { beta: 1.00, extra: 0.000, vol: 0.010, startPrice: 148.00 },
  AMZN: { beta: 1.30, extra: 0.003, vol: 0.080, startPrice:  95.00 },
  BND:  { beta:-0.10, extra: 0.002, vol: 0.010, startPrice:  87.00 },
  VXUS: { beta: 0.85, extra:-0.001, vol: 0.030, startPrice:  55.00 },
  TSLA: { beta: 2.00, extra: 0.008, vol: 0.180, startPrice:  95.00 },
  NVDA: { beta: 1.80, extra: 0.015, vol: 0.140, startPrice:  65.00 },
  META: { beta: 1.50, extra: 0.004, vol: 0.140, startPrice: 215.00 },
};

function generateMarketReturns(count: number): number[] {
  const returns = KNOWN_MARKET_RETURNS.slice(0, count);
  while (returns.length < count) {
    returns.push(0.008 + 0.04 * rng.nextNormal());
  }
  return returns;
}

function generatePriceSeries(ticker: string, marketReturns: number[]): number[] {
  const p = TICKERS[ticker];
  const prices: number[] = [p.startPrice];
  for (const mktReturn of marketReturns) {
    const r = p.beta * mktReturn + p.extra + p.vol * rng.nextNormal();
    prices.push(Math.max(prices[prices.length - 1] * (1 + r), 0.01));
  }
  return prices;
}

// ─── Date generation ──────────────────────────────────────────────────────────

function generateDates(today: string): string[] {
  const [endYear, endMonth] = today.split("-").map(Number);
  const dates: string[] = [];
  for (let y = 2020; y <= endYear; y++) {
    const maxM = y === endYear ? endMonth : 12;
    for (let m = 1; m <= maxM; m++) {
      dates.push(`${y}-${String(m).padStart(2, "0")}-01`);
    }
  }
  if (dates[dates.length - 1] !== today) dates.push(today);
  return dates;
}

// ─── Non-investment value series ──────────────────────────────────────────────

function generateCheckingValues(count: number): number[] {
  let bal = 4500;
  const vals = [bal];
  for (let i = 1; i < count; i++) {
    // Paychecks in, bills out — slow upward drift with high noise
    bal = Math.max(800, bal + 200 + 1400 * rng.nextNormal());
    vals.push(Math.round(bal));
  }
  return vals;
}

function generateHYSAValues(count: number): number[] {
  let bal = 12000;
  const vals = [bal];
  for (let i = 1; i < count; i++) {
    const contrib = 350 + (i / (count - 1)) * 250; // contributions grow over time
    const interest = bal * (0.045 / 12);   // 4.5% APY
    bal += contrib + interest + 100 * rng.nextNormal();
    vals.push(Math.round(Math.max(bal, 0)));
  }
  return vals;
}

function generateMortgageValues(count: number): number[] {
  const rate = 0.04 / 12;
  const payment = 1050; // minimum + modest extra principal
  let bal = 178000;
  const vals = [bal];
  for (let i = 1; i < count; i++) {
    if (bal <= 0) { vals.push(0); continue; }
    const interest = bal * rate;
    const principal = Math.min(payment - interest, bal);
    bal = Math.max(bal - principal, 0);
    vals.push(Math.round(bal));
  }
  return vals;
}

function generateCarLoanValues(count: number): number[] {
  const rate = 0.057 / 12;
  const term = 60; // 5-year loan, fully paid Jan 2025
  const payment = (22000 * rate) / (1 - Math.pow(1 + rate, -term));
  let bal = 22000;
  const vals = [bal];
  for (let i = 1; i < count; i++) {
    if (bal <= 0) { vals.push(0); continue; }
    const interest = bal * rate;
    const principal = Math.min(payment - interest, bal);
    bal = Math.max(bal - principal, 0);
    vals.push(Math.round(bal));
  }
  return vals;
}

function generateCreditCardValues(dates: string[]): number[] {
  const vals = [1200];
  for (let i = 1; i < dates.length; i++) {
    const month = Number(dates[i].slice(5, 7)) - 1;
    // Seasonal pattern: spikes Nov–Jan from holiday spending, lower mid-year
    const seasonal = [2800, 3200, 1800, 900, 700, 550, 600, 750, 900, 1100, 2000, 3400][month];
    const noise = Math.abs(650 * rng.nextNormal());
    vals.push(Math.round(Math.min(5000, Math.max(0, seasonal + noise))));
  }
  return vals;
}

// ─── Main ─────────────────────────────────────────────────────────────────────

async function main(): Promise<void> {
  const DATABASE_URL = process.env.DATABASE_URL;
  if (!DATABASE_URL) throw new Error("DATABASE_URL is not set");

  console.log(`Connecting to ${maskUrl(DATABASE_URL)} ...`);
  const pool = new Pool({ connectionString: DATABASE_URL });
  const db = drizzle({ client: pool, schema });
  await migrate(db, { migrationsFolder: join(process.cwd(), "drizzle") });

  const dates = generateDates(todayString());
  const count = dates.length;
  const lastIdx = count - 1;

  // Build price series for every ticker up front
  const marketReturns = generateMarketReturns(count - 1);
  const prices: Record<string, number[]> = {};
  for (const ticker of Object.keys(TICKERS)) {
    prices[ticker] = generatePriceSeries(ticker, marketReturns);
  }

  // Non-investment series
  const checkingVals   = generateCheckingValues(count);
  const hysaVals       = generateHYSAValues(count);
  const mortgageVals   = generateMortgageValues(count);
  const carLoanVals    = generateCarLoanValues(count);
  const creditCardVals = generateCreditCardValues(dates);

  // Investment account definitions: fixed quantities, prices shift each month
  const investmentDefs = [
    {
      name: "Fidelity Brokerage",
      holdings: [
        { ticker: "AAPL", quantity: 60 },
        { ticker: "MSFT", quantity: 30 },
        { ticker: "VTI",  quantity: 50 },
        { ticker: "AMZN", quantity: 80 },
      ],
    },
    {
      name: "Vanguard Roth IRA",
      holdings: [
        { ticker: "VTI",  quantity: 90  },
        { ticker: "BND",  quantity: 100 },
        { ticker: "VXUS", quantity: 120 },
      ],
    },
    {
      name: "Robinhood",
      holdings: [
        { ticker: "TSLA", quantity: 15 },
        { ticker: "NVDA", quantity: 25 },
        { ticker: "META", quantity: 10 },
      ],
    },
  ];

  function investmentValueAt(
    def: (typeof investmentDefs)[number],
    i: number
  ): number {
    return def.holdings.reduce(
      (sum, h) => sum + h.quantity * prices[h.ticker][i],
      0
    );
  }

  const accountDefs: { key: string; name: string; type: "cash" | "investment" | "liability" }[] = [
    { key: "checking", name: "Chase Checking", type: "cash" },
    { key: "hysa", name: "Marcus High-Yield Savings", type: "cash" },
    { key: "fidelity", name: investmentDefs[0].name, type: "investment" },
    { key: "vanguard", name: investmentDefs[1].name, type: "investment" },
    { key: "robinhood", name: investmentDefs[2].name, type: "investment" },
    { key: "mortgage", name: "Chase Mortgage", type: "liability" },
    { key: "creditCard", name: "Chase Freedom Unlimited", type: "liability" },
    { key: "carLoan", name: "Honda Civic Loan", type: "liability" },
  ];

  const historyCount = await db.transaction(async (tx) => {
    const cleared = await tx.delete(accounts).returning({ id: accounts.id });
    console.log(`Cleared ${cleared.length} account(s) and their history.`);

    const created = await tx
      .insert(accounts)
      .values(accountDefs.map(({ name, type }) => ({ name, type })))
      .returning({ id: accounts.id, name: accounts.name });
    const idOf = (key: string) => created.find((row) => row.name === accountDefs.find((def) => def.key === key)!.name)!.id;
    console.log(`Created ${created.length} accounts.`);

    const cashSeries: [string, number[]][] = [
      ["checking", checkingVals],
      ["hysa", hysaVals],
      ["mortgage", mortgageVals],
      ["creditCard", creditCardVals],
      ["carLoan", carLoanVals],
    ];
    const investmentKeys = ["fidelity", "vanguard", "robinhood"];

    const rows: (typeof historyEntries.$inferInsert)[] = [];
    for (let i = 0; i < dates.length; i++) {
      const date = dates[i];
      const recordedAt = new Date(date + "T12:00:00Z");

      for (const [key, values] of cashSeries) {
        rows.push({ accountId: idOf(key), value: values[i], holdings: [], date, recordedAt });
      }

      investmentDefs.forEach((def, index) => {
        const holdingSnaps = def.holdings.map((h) => ({
          ticker: h.ticker,
          quantity: h.quantity,
          pricePerUnit: parseFloat(prices[h.ticker][i].toFixed(2)),
        }));
        const value = holdingSnaps.reduce((sum, h) => sum + h.quantity * h.pricePerUnit, 0);
        rows.push({ accountId: idOf(investmentKeys[index]), value, holdings: holdingSnaps, date, recordedAt });
      });
    }

    for (let i = 0; i < rows.length; i += 500) {
      await tx.insert(historyEntries).values(rows.slice(i, i + 500));
    }
    return rows.length;
  });

  console.log(`Inserted ${historyCount} history records (${count} dates × 8 accounts, ${dates[0]} to ${dates[lastIdx]}).`);

  // ── Summary ──────────────────────────────────────────────────────────────────

  const totalAssets =
    checkingVals[lastIdx] +
    hysaVals[lastIdx] +
    investmentValueAt(investmentDefs[0], lastIdx) +
    investmentValueAt(investmentDefs[1], lastIdx) +
    investmentValueAt(investmentDefs[2], lastIdx);

  const totalLiabilities =
    mortgageVals[lastIdx] + creditCardVals[lastIdx] + carLoanVals[lastIdx];

  const fmt = (n: number) =>
    n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

  console.log(`
Final snapshot (${dates[lastIdx]}):
  Chase Checking              ${fmt(checkingVals[lastIdx])}
  Marcus HYSA                 ${fmt(hysaVals[lastIdx])}
  Fidelity Brokerage          ${fmt(investmentValueAt(investmentDefs[0], lastIdx))}
  Vanguard Roth IRA           ${fmt(investmentValueAt(investmentDefs[1], lastIdx))}
  Robinhood                   ${fmt(investmentValueAt(investmentDefs[2], lastIdx))}
  ─────────────────────────────────────────
  Total assets                ${fmt(totalAssets)}
  Chase Mortgage              ${fmt(mortgageVals[lastIdx])}
  Chase Freedom Unlimited     ${fmt(creditCardVals[lastIdx])}
  Honda Civic Loan            ${fmt(carLoanVals[lastIdx])}
  Total liabilities           ${fmt(totalLiabilities)}
  ─────────────────────────────────────────
  Net worth                   ${fmt(totalAssets - totalLiabilities)}
`);

  await pool.end();
  console.log("Done.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
