"use client";

import { ReactNode } from "react";
import { LoaderCircle } from "lucide-react";
import CollapsibleCard from "../../ui/CollapsibleCard";
import TextButton from "../../ui/TextButton";
import ChartEmpty from "../../charts/ChartEmpty";
import { changeColor, seriesColor } from "../../charts/chartTheme";
import { todayString } from "../../../lib/utils/filters";
import { formatDate } from "../../../lib/utils/format";
import { InvestmentPlan, mergeForChart, planBuys, simulateInvestment } from "../../../lib/utils/investmentSim";
import { formatWholeUSD } from "../../../lib/utils/money";
import { usePriceHistories } from "../market/usePriceHistories";
import PlanInputs from "./PlanInputs";
import TickerPicker from "./TickerPicker";
import WhatIfChart from "./WhatIfChart";
import WhatIfResults, { TickerResult } from "./WhatIfResults";
import { POPULAR_TICKERS, describePlan, useWhatIfState } from "./plan";

const MAX_SUGGESTIONS = 8;

interface Props {
  holdingTickers: string[];
}

function joinWithAnd(parts: ReactNode[]): ReactNode[] {
  return parts.flatMap((part, index) => {
    if (index === 0) return [part];
    return [index === parts.length - 1 ? " and " : ", ", part];
  });
}

function Headline({ description, results }: { description: string; results: TickerResult[] }) {
  if (results.length === 1) {
    const { ticker, color, simulation } = results[0];
    const gain = simulation.value - simulation.invested;
    return (
      <p className="text-sm leading-relaxed">
        If you invested {description} in <strong>{ticker}</strong>, you would have{" "}
        <strong className="text-base tabular-nums" style={{ color }}>
          {formatWholeUSD(simulation.value)}
        </strong>{" "}
        now. That is{" "}
        <strong className="tabular-nums" style={{ color: changeColor(gain) }}>
          {formatWholeUSD(Math.abs(gain))} {gain >= 0 ? "more" : "less"}
        </strong>{" "}
        than you put in.
      </p>
    );
  }

  const values = results.map(({ ticker, color, simulation }) => (
    <span key={ticker}>
      <strong className="tabular-nums" style={{ color }}>
        {formatWholeUSD(simulation.value)}
      </strong>{" "}
      in {ticker}
    </span>
  ));
  return (
    <p className="text-sm leading-relaxed">
      If you invested {description}, you would have {joinWithAnd(values)} now.
    </p>
  );
}

export default function WhatIfCard({ holdingTickers }: Props) {
  const today = todayString();
  const [state, save, reset] = useWhatIfState(today);
  const { tickers, plan } = state;
  const colors = tickers.map((_, index) => seriesColor(index));
  const loads = usePriceHistories(tickers);
  const suggestions = [...new Set([...holdingTickers, ...POPULAR_TICKERS])].slice(0, MAX_SUGGESTIONS);

  const buys = planBuys(plan, today);
  const description = describePlan(plan, today);
  const results: TickerResult[] = tickers.flatMap((ticker, index) => {
    const load = loads[ticker];
    if (load.status !== "ready") return [];
    return [{ ticker, name: load.history.name, color: colors[index], simulation: simulateInvestment(load.history, buys, plan.reinvestDividends) }];
  });
  const shown = results.filter((result) => result.simulation.points.length > 0);
  const loading = tickers.some((ticker) => loads[ticker].status === "loading");

  function updatePlan(patch: Partial<InvestmentPlan>) {
    save({ tickers, plan: { ...plan, ...patch } });
  }

  function renderOutput() {
    if (tickers.length === 0) return <ChartEmpty className="h-72">Add a stock or fund to see how your money would have grown.</ChartEmpty>;
    if (buys.length === 0 || !description) return <ChartEmpty className="h-72">Enter an amount to invest.</ChartEmpty>;
    if (shown.length === 0 && loading) {
      return (
        <ChartEmpty className="h-72">
          <LoaderCircle size={16} className="mr-2 animate-spin" aria-hidden />
          Loading prices…
        </ChartEmpty>
      );
    }
    if (shown.length === 0) return <ChartEmpty className="h-72">No prices to show. Check the ticker.</ChartEmpty>;

    const rows = mergeForChart(
      shown.map((result) => ({ points: result.simulation.points, carryForward: true })),
      buys
    );
    const lateStarts = shown.filter((result) => result.simulation.movedBuys && result.simulation.firstPriceDate);

    return (
      <div className="flex flex-col gap-4">
        <Headline description={description} results={shown} />
        <WhatIfChart
          rows={rows}
          lines={shown.map((result) => ({ label: result.ticker, color: result.color }))}
          investedLabel="You put in"
          fillFirst={shown.length === 1}
        />
        {lateStarts.map(({ ticker, simulation }) => (
          <p key={ticker} className="rounded-md bg-warning/10 px-3 py-2 text-xs text-text">
            {ticker} prices start on {formatDate(simulation.firstPriceDate!)}. Buys before that date happen on that day.{" "}
            <TextButton className="text-xs" onClick={() => updatePlan({ startDate: simulation.firstPriceDate! })}>
              Start on {formatDate(simulation.firstPriceDate!)}
            </TextButton>
          </p>
        ))}
        <WhatIfResults results={shown} reinvestDividends={plan.reinvestDividends} />
        <p className="text-xs text-muted">
          Prices come from Yahoo Finance. Each buy happens at the closing price of the first trading day on or after its
          date. Fees and taxes are not included.
        </p>
      </div>
    );
  }

  return (
    <CollapsibleCard title="What If I Invested">
      <div className="grid gap-6 desktop:grid-cols-[19rem_minmax(0,1fr)] desktop:gap-8">
        <div className="flex flex-col gap-4">
          <TickerPicker tickers={tickers} colors={colors} loads={loads} suggestions={suggestions} onChange={(next) => save({ tickers: next, plan })} />
          <PlanInputs plan={plan} today={today} onChange={updatePlan} />
          <TextButton className="self-start text-xs" onClick={reset}>
            Reset to the example
          </TextButton>
        </div>
        <div className="min-w-0">{renderOutput()}</div>
      </div>
    </CollapsibleCard>
  );
}
