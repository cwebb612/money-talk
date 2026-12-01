"use client";

import { BarChart, Bar, Cell, XAxis, YAxis, Tooltip, ReferenceLine, ResponsiveContainer } from "recharts";
import { MonthlyChange } from "../../lib/utils/monthlyChange";
import ChartEmpty from "../charts/ChartEmpty";
import { formatMonth, formatSignedUSD } from "../../lib/utils/format";
import { AXIS_PROPS, CHART_MARGIN, TOOLTIP_PROPS, VALUE_AXIS_PROPS, changeColor } from "../charts/chartTheme";

function formatTick(month: string, index: number) {
  const isJanuary = month.endsWith("-01");
  if (index === 0 || isJanuary) return formatMonth(month);
  const [year, m] = month.split("-").map(Number);
  return new Date(year, m - 1, 1).toLocaleDateString("en-US", { month: "short" });
}

export default function MonthlyChangeChart({ data }: { data: MonthlyChange[] }) {
  if (data.length === 0) {
    return <ChartEmpty>Not enough history yet</ChartEmpty>;
  }

  return (
    <ResponsiveContainer width="100%" height={300}>
      <BarChart data={data} margin={CHART_MARGIN}>
        <XAxis
          {...AXIS_PROPS}
          dataKey="month"
          tickFormatter={formatTick}
          minTickGap={20}
        />
        <YAxis {...VALUE_AXIS_PROPS} />
        <ReferenceLine y={0} stroke="var(--color-border)" />
        <Tooltip
          {...TOOLTIP_PROPS}
          cursor={{ fill: "var(--color-subtle)", opacity: 0.6 }}
          labelFormatter={(month) => formatMonth(String(month))}
          formatter={(val: unknown) => [formatSignedUSD(val as number), "Change"]}
        />
        <Bar dataKey="change" radius={[3, 3, 3, 3]}>
          {data.map((d) => (
            <Cell key={d.month} fill={changeColor(d.change)} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
