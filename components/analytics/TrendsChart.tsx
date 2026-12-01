"use client";

import {
  ComposedChart,
  Area,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { formatUSD } from "../../lib/utils/money";
import AreaGradient from "../charts/AreaGradient";
import ChartEmpty from "../charts/ChartEmpty";
import { formatMonthTick, formatTooltipDate } from "../charts/chartFormat";
import {
  BRAND_COLOR,
  CHART_MARGIN,
  CURSOR_LINE,
  TIME_AXIS_PROPS,
  TOOLTIP_PROPS,
  VALUE_AXIS_PROPS,
} from "../charts/chartTheme";

export interface SinglePoint {
  timestamp: number;
  value?: number;
  trend?: number;
}

export interface MultiPoint {
  timestamp: number;
  [key: string]: number | undefined;
}

export interface AccountMeta {
  id: string;
  name: string;
  color: string;
}

interface Props {
  mode: "all" | "per-account";
  singleData: SinglePoint[];
  multiData: MultiPoint[];
  accounts: AccountMeta[];
  domain?: [number, number];
  ticks?: number[];
}

export default function TrendsChart({ mode, singleData, multiData, accounts, domain, ticks }: Props) {
  const isEmpty = mode === "all" ? singleData.length === 0 : multiData.length === 0;

  if (isEmpty) {
    return <ChartEmpty>No history yet</ChartEmpty>;
  }

  const data = mode === "all" ? singleData : multiData;
  const allTs = data.map((d) => d.timestamp);
  const xDomain: [number, number] = domain ?? [Math.min(...allTs), Math.max(...allTs)];

  const xAxis = (
    <XAxis
      {...TIME_AXIS_PROPS}
      domain={xDomain}
      ticks={ticks}
      tickFormatter={formatMonthTick}
      minTickGap={50}
    />
  );

  if (mode === "all") {
    return (
      <ResponsiveContainer width="100%" height={300}>
        <ComposedChart data={singleData} margin={CHART_MARGIN}>
          <defs>
            <AreaGradient id="trendsGradient" color={BRAND_COLOR} />
          </defs>
          {xAxis}
          <YAxis {...VALUE_AXIS_PROPS} />
          <Tooltip
            {...TOOLTIP_PROPS}
          cursor={CURSOR_LINE}
            labelFormatter={formatTooltipDate}
            formatter={(val: unknown, name: unknown) => {
              const formatted = formatUSD(val as number);
              if (name === "trend") return [formatted, "Trend"];
              if (name === "projection") return [formatted, "Projection"];
              return [formatted, "Net Worth"];
            }}
          />
          <Area
            type="monotone"
            dataKey="value"
            stroke={BRAND_COLOR}
            strokeWidth={2}
            fill="url(#trendsGradient)"
            dot={false}
            activeDot={{ r: 4, fill: BRAND_COLOR }}
            connectNulls={false}
          />
          <Line
            type="monotone"
            dataKey="trend"
            stroke={BRAND_COLOR}
            strokeWidth={1}
            strokeOpacity={0.5}
            dot={false}
            activeDot={false}
            connectNulls
          />
        </ComposedChart>
      </ResponsiveContainer>
    );
  }

  return (
    <ResponsiveContainer width="100%" height={300}>
      <ComposedChart data={multiData} margin={CHART_MARGIN}>
        {xAxis}
        <YAxis {...VALUE_AXIS_PROPS} />
        <Tooltip
          {...TOOLTIP_PROPS}
          cursor={CURSOR_LINE}
          labelFormatter={formatTooltipDate}
          formatter={(val: unknown, name: unknown) => {
            const acc = accounts.find((a) => a.id === name);
            return [formatUSD(val as number), acc?.name ?? String(name)];
          }}
        />
        {accounts.map((acc) => (
          <Line
            key={acc.id}
            type="monotone"
            dataKey={acc.id}
            stroke={acc.color}
            strokeWidth={2}
            dot={false}
            activeDot={{ r: 4, fill: acc.color }}
            connectNulls
          />
        ))}
      </ComposedChart>
    </ResponsiveContainer>
  );
}
