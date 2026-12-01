"use client";

import { useState } from "react";
import NetWorthHeader from "./NetWorthHeader";
import NetWorthChart from "./NetWorthChart";
import Card from "../ui/Card";
import SegmentedControl from "../ui/SegmentedControl";
import { changeColor } from "../charts/chartTheme";
import { formatSignedUSD } from "../../lib/utils/format";
import { dateToTimestamp } from "../../lib/utils/monthWindow";
import { CollapsibleHeader, useCollapsible } from "../ui/Collapsible";
import { NoteDTO } from "../../lib/utils/notes";

type Preset = "1M" | "6M" | "YTD" | "1Y" | "5Y" | "All";

const PRESETS: Preset[] = ["1M", "6M", "YTD", "1Y", "5Y", "All"];
const PRESET_OPTIONS = PRESETS.map((value) => ({ value, label: value }));

function getStartTimestamp(preset: Preset): number | null {
  const now = new Date();
  switch (preset) {
    case "1M":  return new Date(now.getFullYear(), now.getMonth() - 1, now.getDate()).getTime();
    case "6M":  return new Date(now.getFullYear(), now.getMonth() - 6, now.getDate()).getTime();
    case "YTD": return new Date(now.getFullYear(), 0, 1).getTime();
    case "1Y":  return new Date(now.getFullYear() - 1, now.getMonth(), now.getDate()).getTime();
    case "5Y":  return new Date(now.getFullYear() - 5, now.getMonth(), now.getDate()).getTime();
    case "All": return null;
  }
}

interface Props {
  value: number;
  updatedAt: string;
  chartData: { date: string; value: number }[];
  notes: NoteDTO[];
  onNotesChanged: () => void;
}

export default function NetWorthCard({ value, updatedAt, chartData, notes, onNotesChanged }: Props) {
  const { expanded, collapsible, toggle } = useCollapsible();
  const [preset, setPreset] = useState<Preset>("All");

  const startTs = getStartTimestamp(preset);

  const filteredData = startTs
    ? chartData.filter((d) => dateToTimestamp(d.date) >= startTs)
    : chartData;

  const endValue = chartData[chartData.length - 1]?.value ?? 0;
  const startValue = (() => {
    if (!startTs) return chartData[0]?.value ?? endValue;
    const before = chartData.filter((d) => dateToTimestamp(d.date) <= startTs);
    return before.length > 0 ? before[before.length - 1].value : (filteredData[0]?.value ?? endValue);
  })();

  const change = endValue - startValue;
  const changePct = startValue !== 0 ? (change / startValue) * 100 : 0;

  return (
    <Card>
      <CollapsibleHeader
        expanded={expanded}
        collapsible={collapsible}
        onToggle={toggle}
        label="chart"
        className="items-start"
      >
        <NetWorthHeader value={value} updatedAt={updatedAt} />
      </CollapsibleHeader>

      {expanded && (
        <div className="mt-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <SegmentedControl ariaLabel="Date range" value={preset} options={PRESET_OPTIONS} onChange={setPreset} />
            {chartData.length > 1 && (
              <span className="text-sm font-medium tabular-nums" style={{ color: changeColor(change) }}>
                {formatSignedUSD(change)} ({changePct >= 0 ? "+" : ""}{changePct.toFixed(1)}%)
              </span>
            )}
          </div>
          <NetWorthChart data={filteredData} notes={notes} onNotesChanged={onNotesChanged} />
        </div>
      )}
    </Card>
  );
}
