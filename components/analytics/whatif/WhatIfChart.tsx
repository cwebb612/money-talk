"use client";

import { Area, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import AreaGradient from "../../charts/AreaGradient";
import {
  CHART_MARGIN,
  CURSOR_LINE,
  NEUTRAL_COLOR,
  TIME_AXIS_PROPS,
  TOOLTIP_CLASS,
  VALUE_AXIS_PROPS,
  changeColor,
} from "../../charts/chartTheme";
import { formatMonthTick, formatTimestamp } from "../../../lib/utils/format";
import { MergedRow, gainPercent } from "../../../lib/utils/investmentSim";
import { formatWholeUSD } from "../../../lib/utils/money";
import { dateToTimestamp, monthTicks } from "../../../lib/utils/monthWindow";

export interface ChartLine {
  label: string;
  color: string;
  dots?: boolean;
}

interface Props {
  rows: MergedRow[];
  lines: ChartLine[];
  investedLabel: string;
  fillFirst?: boolean;
  height?: number;
}

type ChartPoint = { timestamp: number; invested: number } & Record<string, number | null>;

const INVESTED_DASH = "4 4";

function formatPercent(value: number | null): string {
  if (value === null) return "";
  return `${value >= 0 ? "+" : ""}${value.toFixed(1)}%`;
}

function Swatch({ color, dashed = false }: { color: string; dashed?: boolean }) {
  return dashed ? (
    <span className="inline-block w-3 border-t-2 border-dashed" style={{ borderColor: color }} aria-hidden />
  ) : (
    <span className="inline-block size-2 rounded-sm" style={{ backgroundColor: color }} aria-hidden />
  );
}

function ChartTooltip({ active, payload, lines, investedLabel }: {
  active?: boolean;
  payload?: { payload: ChartPoint }[];
  lines: ChartLine[];
  investedLabel: string;
}) {
  if (!active || !payload?.length) return null;
  const point = payload[0].payload;

  return (
    <div className={`${TOOLTIP_CLASS} flex min-w-48 flex-col gap-1`}>
      <div className="font-semibold">{formatTimestamp(point.timestamp)}</div>
      {lines.map((line, index) => {
        const value = point[`s${index}`];
        if (value === null || value === undefined) return null;
        const gain = gainPercent(value, point.invested);
        return (
          <div key={line.label} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-muted">
              <Swatch color={line.color} />
              {line.label}
            </span>
            <span className="tabular-nums">
              {formatWholeUSD(value)}
              {gain !== null && (
                <span className="ml-1.5" style={{ color: changeColor(gain) }}>
                  {formatPercent(gain)}
                </span>
              )}
            </span>
          </div>
        );
      })}
      <div className="flex items-center justify-between gap-4 border-t border-border pt-1">
        <span className="flex items-center gap-1.5 text-muted">
          <Swatch color={NEUTRAL_COLOR} dashed />
          {investedLabel}
        </span>
        <span className="tabular-nums">{formatWholeUSD(point.invested)}</span>
      </div>
    </div>
  );
}

export default function WhatIfChart({ rows, lines, investedLabel, fillFirst = false, height = 300 }: Props) {
  const data: ChartPoint[] = rows.map((row) => {
    const point: ChartPoint = { timestamp: dateToTimestamp(row.date), invested: row.invested };
    row.values.forEach((value, index) => (point[`s${index}`] = value));
    return point;
  });
  const first = data[0].timestamp;
  const last = data[data.length - 1].timestamp;
  const sparse = data.length < 60;

  return (
    <div>
      <ResponsiveContainer width="100%" height={height}>
        <ComposedChart data={data} margin={CHART_MARGIN}>
          <defs>
            <AreaGradient id="whatIfGradient" color={lines[0]?.color ?? NEUTRAL_COLOR} />
          </defs>
          <XAxis {...TIME_AXIS_PROPS} domain={[first, last]} ticks={monthTicks(first, last)} tickFormatter={formatMonthTick} minTickGap={40} />
          <YAxis {...VALUE_AXIS_PROPS} />
          <Tooltip cursor={CURSOR_LINE} content={<ChartTooltip lines={lines} investedLabel={investedLabel} />} />
          <Line
            type="stepAfter"
            dataKey="invested"
            stroke={NEUTRAL_COLOR}
            strokeWidth={1.5}
            strokeDasharray={INVESTED_DASH}
            dot={false}
            activeDot={false}
            isAnimationActive={false}
          />
          {lines.map((line, index) =>
            fillFirst && index === 0 ? (
              <Area
                key={line.label}
                type="monotone"
                dataKey={`s${index}`}
                stroke={line.color}
                strokeWidth={2}
                fill="url(#whatIfGradient)"
                dot={false}
                activeDot={{ r: 4, fill: line.color }}
                connectNulls
                isAnimationActive={false}
              />
            ) : (
              <Line
                key={line.label}
                type="monotone"
                dataKey={`s${index}`}
                stroke={line.color}
                strokeWidth={2}
                dot={sparse || line.dots ? { r: 2.5, fill: line.color, strokeWidth: 0 } : false}
                activeDot={{ r: 4, fill: line.color }}
                connectNulls
                isAnimationActive={false}
              />
            )
          )}
        </ComposedChart>
      </ResponsiveContainer>
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs">
        {lines.map((line) => (
          <span key={line.label} className="flex items-center gap-1.5 text-muted">
            <Swatch color={line.color} />
            {line.label}
          </span>
        ))}
        <span className="flex items-center gap-1.5 text-muted">
          <Swatch color={NEUTRAL_COLOR} dashed />
          {investedLabel}
        </span>
      </div>
    </div>
  );
}
