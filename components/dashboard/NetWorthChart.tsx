"use client";

import { useState } from "react";
import {
  AreaChart,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Area,
} from "recharts";
import AreaGradient from "../charts/AreaGradient";
import ChartEmpty from "../charts/ChartEmpty";
import { formatTooltipDate } from "../charts/chartFormat";
import { BRAND_COLOR, CHART_MARGIN, CURSOR_LINE, TIME_AXIS_PROPS, TOOLTIP_CLASS, VALUE_AXIS_PROPS } from "../charts/chartTheme";
import { dateToTimestamp } from "../../lib/utils/monthWindow";
import { formatUSD } from "../../lib/utils/money";
import { NoteDTO, attachNotesToSeries } from "../../lib/utils/notes";
import ChartNotesDrawer from "../notes/ChartNotesDrawer";

interface DataPoint {
  date: string;
  value: number;
}

interface ChartPoint extends DataPoint {
  timestamp: number;
  notes: NoteDTO[];
}

interface NetWorthChartProps {
  data: DataPoint[];
  label?: string;
  notes?: NoteDTO[];
  onNotesChanged?: () => void;
  noteAccountId?: string;
}

const MAX_TOOLTIP_NOTES = 3;

function formatTick(ts: number) {
  return new Date(ts).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

interface ChartTooltipProps {
  active?: boolean;
  payload?: { payload: ChartPoint }[];
  seriesLabel: string;
  clickable: boolean;
}

function ChartTooltip({ active, payload, seriesLabel, clickable }: ChartTooltipProps) {
  if (!active || !payload?.length) return null;
  const point = payload[0].payload;
  const shownNotes = point.notes.slice(0, MAX_TOOLTIP_NOTES);
  const hiddenCount = point.notes.length - shownNotes.length;

  return (
    <div className={`${TOOLTIP_CLASS} max-w-70`}>
      <p className="text-muted">{formatTooltipDate(point.timestamp)}</p>
      <p>
        {seriesLabel}: <span className="font-semibold">{formatUSD(point.value)}</span>
      </p>
      {shownNotes.length > 0 && (
        <div className="mt-2 flex flex-col gap-1.5 border-t border-border pt-2">
          {shownNotes.map((note) => (
            <p key={note._id} className="line-clamp-3 whitespace-pre-wrap">
              {note.accountName && <span className="font-medium">{note.accountName}: </span>}
              {note.body}
            </p>
          ))}
          {hiddenCount > 0 && (
            <p className="text-muted">+{hiddenCount} more</p>
          )}
        </div>
      )}
      {clickable && (
        <p className="mt-2 text-muted">
          {point.notes.length > 0 ? "Click to view notes" : "Click to add a note"}
        </p>
      )}
    </div>
  );
}

interface NoteDotProps {
  cx?: number;
  cy?: number;
  index?: number;
  payload?: ChartPoint;
}

function NoteDot({ cx, cy, index, payload }: NoteDotProps) {
  if (cx == null || cy == null || !payload?.notes.length) return <g key={`note-dot-${index}`} />;
  return (
    <circle
      key={`note-dot-${index}`}
      cx={cx}
      cy={cy}
      r={5}
      fill="var(--color-card)"
      stroke={BRAND_COLOR}
      strokeWidth={2}
    />
  );
}

export default function NetWorthChart({
  data,
  label = "Net Worth",
  notes = [],
  onNotesChanged,
  noteAccountId,
}: NetWorthChartProps) {
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  if (data.length === 0) {
    return <ChartEmpty>No history yet</ChartEmpty>;
  }

  const clickable = onNotesChanged != null;
  const chartData: ChartPoint[] = attachNotesToSeries(data, notes).map((d) => ({
    ...d,
    timestamp: dateToTimestamp(d.date),
  }));
  const domain: [number, number] = [chartData[0].timestamp, chartData[chartData.length - 1].timestamp];
  const selectedNotes = chartData.find((d) => d.date === selectedDate)?.notes ?? [];

  function handleClick(state: { activeTooltipIndex?: number | string | null }) {
    const index = Number(state.activeTooltipIndex);
    const point = Number.isInteger(index) ? chartData[index] : undefined;
    if (point) setSelectedDate(point.date);
  }

  return (
    <>
      <div className={clickable ? "*:cursor-pointer" : ""}>
        <ResponsiveContainer width="100%" height={300}>
          <AreaChart
            data={chartData}
            margin={CHART_MARGIN}
            onClick={clickable ? handleClick : undefined}
          >
            <defs>
              <AreaGradient id="netWorthGradient" color={BRAND_COLOR} />
            </defs>
            <XAxis
              {...TIME_AXIS_PROPS}
              domain={domain}
              tickFormatter={formatTick}
              minTickGap={50}
            />
            <YAxis {...VALUE_AXIS_PROPS} />
            <Tooltip cursor={CURSOR_LINE} content={<ChartTooltip seriesLabel={label} clickable={clickable} />} />
            <Area
              type="monotone"
              dataKey="value"
              stroke={BRAND_COLOR}
              strokeWidth={2}
              fill="url(#netWorthGradient)"
              dot={NoteDot}
              activeDot={{ r: 4, fill: BRAND_COLOR }}
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
      {clickable && (
        <ChartNotesDrawer
          date={selectedDate}
          notes={selectedNotes}
          accountId={noteAccountId}
          onClose={() => setSelectedDate(null)}
          onChanged={onNotesChanged}
        />
      )}
    </>
  );
}
