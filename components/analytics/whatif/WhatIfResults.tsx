import InfoTip from "../../ui/InfoTip";
import StatGrid from "../StatGrid";
import { changeColor } from "../../charts/chartTheme";
import { Simulation, gainPercent } from "../../../lib/utils/investmentSim";
import { formatWholeUSD } from "../../../lib/utils/money";

export interface TickerResult {
  ticker: string;
  name: string;
  color: string;
  simulation: Simulation;
}

interface Props {
  results: TickerResult[];
  reinvestDividends: boolean;
}

export function formatRate(rate: number | null): string {
  if (rate === null) return "—";
  const percent = rate * 100;
  return `${percent >= 0 ? "+" : ""}${percent.toFixed(1)}%`;
}

export function formatGainPercent(value: number, invested: number): string | null {
  const gain = gainPercent(value, invested);
  return gain === null ? null : `${gain >= 0 ? "+" : ""}${gain.toFixed(1)}%`;
}

export function AnnualReturnInfo() {
  return (
    <InfoTip label="About the yearly return">
      <span className="block">The average growth per year of the money you put in.</span>
      <span className="block mt-1">
        It counts the date of each buy, so money added last month counts less than money added years ago.
      </span>
      <span className="block mt-1">It shows after the first buy is one year old.</span>
    </InfoTip>
  );
}

export function formatSignedWhole(value: number): string {
  return `${value >= 0 ? "+" : ""}${formatWholeUSD(value)}`;
}

function wholeOrSmall(value: number): string {
  return value > 0 && value < 1 ? "<$1" : formatWholeUSD(value);
}

function SingleResult({ result, reinvestDividends }: { result: TickerResult; reinvestDividends: boolean }) {
  const { simulation, color } = result;
  const gain = simulation.value - simulation.invested;

  return (
    <StatGrid
      stats={[
        { label: "Value now", value: formatWholeUSD(simulation.value), color },
        { label: "You put in", value: formatWholeUSD(simulation.invested), color: "var(--color-text)" },
        {
          label: "Gain",
          value: formatSignedWhole(gain),
          sub: formatGainPercent(simulation.value, simulation.invested),
          color: changeColor(gain),
        },
        {
          label: "Yearly return",
          value: formatRate(simulation.annualReturn),
          sub: simulation.annualReturn === null ? "After 1 year" : null,
          color: changeColor(simulation.annualReturn),
          info: <AnnualReturnInfo />,
        },
        {
          label: "Dividends",
          value: wholeOrSmall(simulation.dividends),
          sub: simulation.dividends > 0 ? (reinvestDividends ? "Reinvested" : "Kept as cash") : "None paid",
          color: "var(--color-text)",
        },
      ]}
    />
  );
}

function CompareTable({ results }: { results: TickerResult[] }) {
  const best = results.reduce((top, r) => (r.simulation.value > top.simulation.value ? r : top), results[0]);
  const headClass = "pb-2 text-right text-xs font-medium text-muted";

  return (
    <div className="mt-5 overflow-x-auto border-t border-border pt-4">
      <table className="w-full text-sm">
        <thead>
          <tr>
            <th className={`${headClass} text-left`}>Ticker</th>
            <th className={headClass}>Value now</th>
            <th className={headClass}>Gain</th>
            <th className={headClass}>
              <span className="inline-flex items-center gap-1">
                Yearly return
                <AnnualReturnInfo />
              </span>
            </th>
            <th className={headClass}>Dividends</th>
          </tr>
        </thead>
        <tbody>
          {results.map(({ ticker, name, color, simulation }) => {
            const gain = simulation.value - simulation.invested;
            return (
              <tr key={ticker} className="border-t border-border">
                <td className="py-2 pr-3">
                  <span className="flex items-center gap-2 font-semibold" title={name}>
                    <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: color }} aria-hidden />
                    {ticker}
                    {ticker === best.ticker && (
                      <span className="rounded bg-positive/15 px-1.5 py-0.5 text-[0.65rem] font-semibold text-positive">Best</span>
                    )}
                  </span>
                </td>
                <td className="py-2 text-right font-semibold tabular-nums">{formatWholeUSD(simulation.value)}</td>
                <td className="py-2 text-right tabular-nums" style={{ color: changeColor(gain) }}>
                  {formatGainPercent(simulation.value, simulation.invested) ?? "—"}
                </td>
                <td className="py-2 text-right tabular-nums" style={{ color: changeColor(simulation.annualReturn) }}>
                  {formatRate(simulation.annualReturn)}
                </td>
                <td className="py-2 text-right tabular-nums">{wholeOrSmall(simulation.dividends)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="mt-2 text-xs text-muted">You put in {formatWholeUSD(results[0].simulation.invested)} for each ticker.</p>
    </div>
  );
}

export default function WhatIfResults({ results, reinvestDividends }: Props) {
  if (results.length === 0) return null;
  if (results.length === 1) return <SingleResult result={results[0]} reinvestDividends={reinvestDividends} />;
  return <CompareTable results={results} />;
}
