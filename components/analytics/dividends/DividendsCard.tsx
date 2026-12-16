"use client";

import { ReactNode } from "react";
import { LoaderCircle } from "lucide-react";
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import CollapsibleCard from "../../ui/CollapsibleCard";
import ChartEmpty from "../../charts/ChartEmpty";
import StatGrid from "../StatGrid";
import { AXIS_PROPS, BRAND_COLOR, CHART_MARGIN, NEUTRAL_COLOR, TOOLTIP_CLASS, VALUE_AXIS_PROPS, seriesColor } from "../../charts/chartTheme";
import { PriceSeries } from "../../../lib/types/market";
import { DividendRow, Position, YearIncome, dividendRow, incomeByYear } from "../../../lib/utils/dividends";
import { todayString } from "../../../lib/utils/filters";
import { formatDate } from "../../../lib/utils/format";
import { formatUSD, formatWholeUSD } from "../../../lib/utils/money";
import { usePriceHistories } from "../market/usePriceHistories";

const YEARS_SHOWN = 10;
const MAX_STACKED = 7;
const OTHER_KEY = "Other";

interface Props {
  positions: Position[];
}

interface Segment {
  key: string;
  color: string;
}

type YearBar = { label: string; year: number; total: number } & Record<string, number | string>;

function Waiting({ children }: { children: ReactNode }) {
  return <ChartEmpty className="h-56">{children}</ChartEmpty>;
}

function toBars(years: YearIncome[], segments: Segment[]): YearBar[] {
  const named = new Set(segments.map((s) => s.key));
  return years.map(({ year, total, byTicker }) => {
    const bar: YearBar = { label: String(year), year, total };
    for (const [ticker, amount] of Object.entries(byTicker)) {
      const key = named.has(ticker) ? ticker : OTHER_KEY;
      bar[key] = ((bar[key] as number | undefined) ?? 0) + amount;
    }
    return bar;
  });
}

function YearTooltip({ active, payload, segments, currentYear }: {
  active?: boolean;
  payload?: { payload: YearBar }[];
  segments: Segment[];
  currentYear: number;
}) {
  if (!active || !payload?.length) return null;
  const bar = payload[0].payload;
  return (
    <div className={`${TOOLTIP_CLASS} flex min-w-44 flex-col gap-1`}>
      <div className="font-semibold">
        {bar.year}
        {bar.year === currentYear && <span className="font-normal text-muted"> (so far)</span>}
      </div>
      {segments
        .filter((segment) => typeof bar[segment.key] === "number")
        .map((segment) => (
          <div key={segment.key} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-muted">
              <span className="inline-block size-2 rounded-sm" style={{ backgroundColor: segment.color }} aria-hidden />
              {segment.key}
            </span>
            <span className="tabular-nums">{formatUSD(bar[segment.key] as number)}</span>
          </div>
        ))}
      <div className="flex justify-between gap-4 border-t border-border pt-1">
        <span className="text-muted">Total</span>
        <span className="font-semibold tabular-nums">{formatUSD(bar.total)}</span>
      </div>
    </div>
  );
}

function IncomeTable({ rows, colorOf }: { rows: DividendRow[]; colorOf: (ticker: string) => string }) {
  const headClass = "pb-2 text-right text-xs font-medium text-muted";
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr>
            <th className={`${headClass} text-left`}>Ticker</th>
            <th className={headClass}>Per year</th>
            <th className={headClass}>Yield</th>
            <th className={`${headClass} hidden phone:table-cell`}>Last paid</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.ticker} className="border-t border-border">
              <td className="py-2 pr-3">
                <span className="flex items-center gap-2" title={row.name}>
                  <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: colorOf(row.ticker) }} aria-hidden />
                  <span className="font-semibold">{row.ticker}</span>
                  <span className="text-xs text-muted">{row.schedule}</span>
                </span>
              </td>
              <td className="py-2 text-right font-semibold tabular-nums">{formatUSD(row.yearlyIncome)}</td>
              <td className="py-2 text-right tabular-nums">{row.yieldPercent === null ? "—" : `${row.yieldPercent.toFixed(2)}%`}</td>
              <td className="hidden py-2 text-right text-xs text-muted phone:table-cell">
                {row.lastPayment ? `${formatUSD(row.lastPayment.amount)}/sh · ${formatDate(row.lastPayment.date)}` : "—"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function DividendsCard({ positions }: Props) {
  const today = todayString();
  const currentYear = Number(today.slice(0, 4));
  const firstYear = currentYear - YEARS_SHOWN + 1;
  const loads = usePriceHistories(
    positions.map((p) => p.ticker),
    `${firstYear}-01-01`
  );

  function renderOutput() {
    if (positions.length === 0) return <Waiting>Add holdings to an investment account to see dividend income.</Waiting>;
    if (positions.some((p) => loads[p.ticker].status === "loading")) {
      return (
        <Waiting>
          <LoaderCircle size={16} className="mr-2 animate-spin" aria-hidden />
          Loading dividends for {positions.length} {positions.length === 1 ? "holding" : "holdings"}…
        </Waiting>
      );
    }

    const histories = new Map<string, PriceSeries>();
    const rows: DividendRow[] = [];
    const failed: string[] = [];
    for (const position of positions) {
      const load = loads[position.ticker];
      if (load.status === "ready") {
        histories.set(position.ticker, load.history);
        rows.push(dividendRow(position, load.history, today));
      } else {
        failed.push(position.ticker);
      }
    }

    const payers = rows.filter((row) => row.yearlyIncome > 0).sort((a, b) => b.yearlyIncome - a.yearlyIncome);
    const nonPayers = rows.filter((row) => row.yearlyIncome <= 0).map((row) => row.ticker);
    const income = payers.reduce((sum, row) => sum + row.yearlyIncome, 0);
    const value = rows.reduce((sum, row) => sum + row.value, 0);

    const segments: Segment[] = payers.slice(0, MAX_STACKED).map((row, index) => ({ key: row.ticker, color: seriesColor(index) }));
    if (payers.length > MAX_STACKED) segments.push({ key: OTHER_KEY, color: NEUTRAL_COLOR });
    const colorOf = (ticker: string) => segments.find((s) => s.key === ticker)?.color ?? NEUTRAL_COLOR;

    const years = incomeByYear(positions, histories, firstYear, currentYear);
    const firstPaid = years.findIndex((year) => year.total > 0);
    const bars = firstPaid === -1 ? [] : toBars(years.slice(firstPaid), segments);

    return (
      <div className="flex flex-col gap-4">
        {payers.length === 0 ? (
          <Waiting>None of your holdings paid a dividend in the last 12 months.</Waiting>
        ) : (
          <>
            <StatGrid
              stats={[
                { label: "Yearly income", value: formatWholeUSD(income), color: BRAND_COLOR },
                { label: "Per month", value: formatWholeUSD(income / 12), sub: "on average", color: "var(--color-text)" },
                {
                  label: "Yield",
                  value: value > 0 ? `${((income / value) * 100).toFixed(2)}%` : "—",
                  sub: `on ${formatWholeUSD(value)}`,
                  color: "var(--color-text)",
                },
              ]}
            />
            {bars.length > 0 && (
              <div>
                <p className="mb-2 text-xs font-medium text-muted">Income per year with the shares you hold now</p>
                <ResponsiveContainer width="100%" height={200}>
                  <BarChart data={bars} margin={CHART_MARGIN}>
                    <XAxis {...AXIS_PROPS} dataKey="label" />
                    <YAxis {...VALUE_AXIS_PROPS} />
                    <Tooltip cursor={{ fill: "var(--color-subtle)" }} content={<YearTooltip segments={segments} currentYear={currentYear} />} />
                    {segments.map((segment, index) => (
                      <Bar
                        key={segment.key}
                        dataKey={segment.key}
                        stackId="income"
                        fill={segment.color}
                        radius={index === segments.length - 1 ? [3, 3, 0, 0] : 0}
                        isAnimationActive={false}
                      />
                    ))}
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
            <IncomeTable rows={payers} colorOf={colorOf} />
          </>
        )}
        {nonPayers.length > 0 && <p className="text-xs text-muted">No dividends in the last 12 months: {nonPayers.join(", ")}.</p>}
        {failed.length > 0 && <p className="text-xs text-muted">No price data for: {failed.join(", ")}.</p>}
        <p className="text-xs text-muted">
          Based on the dividends of the last 12 months and the shares you hold now in all investment accounts. Past years
          assume that you held the same shares.
        </p>
      </div>
    );
  }

  return <CollapsibleCard title="Dividend Income">{renderOutput()}</CollapsibleCard>;
}
