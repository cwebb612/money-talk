"use client";

import { ComposedChart, Area, Line, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";
import ChartEmpty from "../charts/ChartEmpty";
import { formatMonthTick, formatTooltipDate } from "../charts/chartFormat";
import {
  CHART_MARGIN,
  CURSOR_LINE,
  NEUTRAL_COLOR,
  TIME_AXIS_PROPS,
  TOOLTIP_PROPS,
  VALUE_AXIS_PROPS,
} from "../charts/chartTheme";
import { formatCompactUSD } from "../../lib/utils/money";
import { DatedValue, addMonths, dateToTimestamp, monthTicks, sliceWindow, timestampToDate } from "../../lib/utils/monthWindow";
import { GoalDTO, GoalMetric, formatGoalValue, isPercentMetric, targetAt } from "../../lib/utils/goals";

export interface GoalChartPoint {
  timestamp: number;
  actual?: number;
  target: number;
}

const HISTORY_MONTHS_BEFORE_START = 12;

export function goalChartPoints(goal: GoalDTO, history: DatedValue[], today: string): GoalChartPoint[] {
  const todayTs = dateToTimestamp(today);
  const windowStart = addMonths(dateToTimestamp(goal.startDate), -HISTORY_MONTHS_BEFORE_START);
  const past = sliceWindow(history, windowStart).map((d) => ({
    timestamp: dateToTimestamp(d.date),
    actual: d.value,
    target: targetAt(goal, d.date),
  }));

  const endTs = goal.targetDate ? Math.max(todayTs, dateToTimestamp(goal.targetDate)) : todayTs;
  const future: GoalChartPoint[] = [];
  for (let ts = addMonths(todayTs, 1); ts <= endTs; ts = addMonths(ts, 1)) {
    future.push({ timestamp: ts, target: targetAt(goal, timestampToDate(ts)) });
  }
  if (goal.targetDate && endTs > todayTs) future.push({ timestamp: endTs, target: targetAt(goal, goal.targetDate) });

  return [...past, ...future];
}

export default function GoalChart({ data, metric, color }: { data: GoalChartPoint[]; metric: GoalMetric; color: string }) {
  const tickFormat = (v: number) => (isPercentMetric(metric) ? `${Math.round(v)}%` : formatCompactUSD(v));
  if (data.length < 2) {
    return <ChartEmpty className="h-24">Not enough history for a chart yet</ChartEmpty>;
  }

  const first = data[0].timestamp;
  const last = data[data.length - 1].timestamp;

  return (
    <div>
      <ResponsiveContainer width="100%" height={150}>
        <ComposedChart data={data} margin={CHART_MARGIN}>
          <XAxis
            {...TIME_AXIS_PROPS}
            domain={[first, last]}
            ticks={monthTicks(first, last)}
            tickFormatter={formatMonthTick}
            minTickGap={40}
          />
          <YAxis {...VALUE_AXIS_PROPS} tickFormatter={tickFormat} />
          <Tooltip
            {...TOOLTIP_PROPS}
            cursor={CURSOR_LINE}
            labelFormatter={formatTooltipDate}
            formatter={(val: unknown, name: unknown) => [formatGoalValue(metric, val as number), name === "actual" ? "Actual" : "Target"]}
          />
          <Area
            type="monotone"
            dataKey="actual"
            stroke={color}
            strokeWidth={2}
            fill={color}
            fillOpacity={0.15}
            dot={false}
            activeDot={{ r: 4, fill: color }}
            isAnimationActive={false}
          />
          <Line
            type="monotone"
            dataKey="target"
            stroke={NEUTRAL_COLOR}
            strokeWidth={1.5}
            strokeDasharray="5 4"
            dot={false}
            activeDot={false}
            isAnimationActive={false}
          />
        </ComposedChart>
      </ResponsiveContainer>
      <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2 text-xs text-muted">
        <span className="flex items-center gap-1.5">
          <span className="inline-block w-4 border-t-2" style={{ borderColor: color }} />
          Actual
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block w-4 border-t-2 border-dashed" style={{ borderColor: NEUTRAL_COLOR }} />
          Target
        </span>
      </div>
    </div>
  );
}
