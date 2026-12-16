"use client";

import { FormEvent, ReactNode, useState } from "react";
import { LoaderCircle } from "lucide-react";
import CollapsibleCard from "../../ui/CollapsibleCard";
import Input from "../../ui/Input";
import SegmentedControl from "../../ui/SegmentedControl";
import Select from "../../ui/Select";
import ChartEmpty from "../../charts/ChartEmpty";
import StatGrid from "../StatGrid";
import { BRAND_COLOR, changeColor, seriesColor } from "../../charts/chartTheme";
import { HoldingsEntry, compareToBenchmark } from "../../../lib/utils/benchmark";
import { formatDate } from "../../../lib/utils/format";
import { mergeForChart } from "../../../lib/utils/investmentSim";
import { formatWholeUSD } from "../../../lib/utils/money";
import { normalizeTicker } from "../../../lib/utils/ticker";
import { usePriceHistories } from "../market/usePriceHistories";
import WhatIfChart from "../whatif/WhatIfChart";
import { AnnualReturnInfo, formatRate } from "../whatif/WhatIfResults";

const ALL_ACCOUNTS = "all";
const BENCHMARK_OPTIONS = [
  { value: "SPY", label: "S&P 500" },
  { value: "VTI", label: "Total US" },
  { value: "QQQ", label: "Nasdaq 100" },
];
const BENCHMARK_COLOR = seriesColor(1);

interface Props {
  accounts: { id: string; name: string }[];
  entries: HoldingsEntry[];
}

function Waiting({ children }: { children: ReactNode }) {
  return <ChartEmpty className="h-60">{children}</ChartEmpty>;
}

export default function BenchmarkCard({ accounts, entries }: Props) {
  const [accountId, setAccountId] = useState(ALL_ACCOUNTS);
  const [ticker, setTicker] = useState("SPY");
  const [otherDraft, setOtherDraft] = useState("");

  const firstDate = entries[0]?.date;
  const load = usePriceHistories(entries.length > 0 ? [ticker] : [], firstDate)[ticker];

  const withHistory = accounts.filter((account) => entries.some((entry) => entry.accountId === account.id));
  const accountOptions = [
    { value: ALL_ACCOUNTS, label: "All investment accounts" },
    ...withHistory.map((account) => ({ value: account.id, label: account.name })),
  ];
  const selected = accountId === ALL_ACCOUNTS ? entries : entries.filter((entry) => entry.accountId === accountId);
  const subject = accountId === ALL_ACCOUNTS ? "Your investments" : withHistory.find((a) => a.id === accountId)?.name ?? "This account";
  const isPreset = BENCHMARK_OPTIONS.some((option) => option.value === ticker);

  function submitOther(e: FormEvent) {
    e.preventDefault();
    const next = normalizeTicker(otherDraft);
    if (next) setTicker(next);
  }

  function renderOutput() {
    if (withHistory.length === 0) return <Waiting>Add an investment account to compare it with the market.</Waiting>;
    if (!load || load.status === "loading") {
      return (
        <Waiting>
          <LoaderCircle size={16} className="mr-2 animate-spin" aria-hidden />
          Loading {ticker} prices…
        </Waiting>
      );
    }
    if (load.status === "error") return <Waiting>{load.message}</Waiting>;

    const comparison = compareToBenchmark(selected, load.history);
    if (!comparison) return <Waiting>Update this account on two or more dates to compare it.</Waiting>;

    const { actual, benchmark, netDeposits, deposits, asOf } = comparison;
    const lead = actual.value - benchmark.value;
    const rows = mergeForChart(
      [
        { points: actual.points, carryForward: false },
        { points: benchmark.points, carryForward: true },
      ],
      deposits
    );

    return (
      <div className="flex flex-col gap-4">
        <p className="text-sm leading-relaxed">
          {subject} {subject === "Your investments" ? "are" : "is"} worth{" "}
          <strong className="tabular-nums" style={{ color: BRAND_COLOR }}>
            {formatWholeUSD(actual.value)}
          </strong>
          . The same deposits in {ticker} would be worth{" "}
          <strong className="tabular-nums" style={{ color: BENCHMARK_COLOR }}>
            {formatWholeUSD(benchmark.value)}
          </strong>
          .{" "}
          <strong style={{ color: changeColor(lead) }}>
            {lead >= 0 ? `You are ${formatWholeUSD(lead)} ahead.` : `You are ${formatWholeUSD(-lead)} behind.`}
          </strong>
        </p>
        <WhatIfChart
          rows={rows}
          lines={[
            { label: subject, color: BRAND_COLOR, dots: true },
            { label: ticker, color: BENCHMARK_COLOR },
          ]}
          investedLabel="Net deposits"
          height={240}
        />
        <StatGrid
          stats={[
            { label: "Your yearly return", value: formatRate(actual.annualReturn), color: changeColor(actual.annualReturn), info: <AnnualReturnInfo /> },
            { label: `${ticker} yearly return`, value: formatRate(benchmark.annualReturn), color: changeColor(benchmark.annualReturn) },
            { label: "Net deposits", value: formatWholeUSD(netDeposits), color: "var(--color-text)" },
          ]}
        />
        <p className="text-xs text-muted">
          Deposits are estimated from the changes in your share counts between updates, at the prices you entered. Price
          changes do not count as deposits. Both values are from {formatDate(asOf)}, your last update. Dividends in{" "}
          {ticker} are reinvested.
        </p>
      </div>
    );
  }

  return (
    <CollapsibleCard title="Compare With the Market">
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {withHistory.length > 1 && (
          <div className="w-56 max-w-full">
            <Select value={accountId} options={accountOptions} onChange={setAccountId} />
          </div>
        )}
        <SegmentedControl ariaLabel="Benchmark" value={isPreset ? ticker : ""} options={BENCHMARK_OPTIONS}
          onChange={(next) => {
            setTicker(next);
            setOtherDraft("");
          }}
        />
        <form onSubmit={submitOther} className="flex">
          <Input
            aria-label="Other benchmark ticker"
            value={otherDraft}
            onChange={(e) => setOtherDraft(e.target.value.toUpperCase())}
            onBlur={(e) => {
              const next = normalizeTicker(e.target.value);
              if (next) setTicker(next);
            }}
            placeholder={isPreset ? "Other" : ticker}
            autoComplete="off"
            spellCheck={false}
            className={`h-8 w-24 uppercase placeholder:normal-case ${isPreset ? "" : "border-accent"}`}
          />
        </form>
      </div>
      {renderOutput()}
    </CollapsibleCard>
  );
}
