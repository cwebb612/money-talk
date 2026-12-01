"use client";

import { ComposedChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, TooltipContentProps } from "recharts";
import { NameType, ValueType } from "recharts/types/component/DefaultTooltipContent";
import { formatUSD } from "../../lib/utils/money";
import AreaGradient from "../charts/AreaGradient";
import ChartEmpty from "../charts/ChartEmpty";
import { formatMonthTick, formatTooltipDate } from "../charts/chartFormat";
import {
  CHART_MARGIN,
  CURSOR_LINE,
  GAIN_COLOR,
  LOSS_COLOR,
  TIME_AXIS_PROPS,
  TOOLTIP_CLASS,
  VALUE_AXIS_PROPS,
} from "../charts/chartTheme";

export interface AssetLiabilityChartPoint {
  timestamp: number;
  assets: number;
  liabilities: number;
}

interface Props {
  data: AssetLiabilityChartPoint[];
  domain?: [number, number];
  ticks?: number[];
}

function BreakdownTooltip({ active, payload, label }: TooltipContentProps<ValueType, NameType>) {
  if (!active || !payload?.length) return null;
  const { assets, liabilities } = payload[0].payload as AssetLiabilityChartPoint;

  return (
    <div className={`${TOOLTIP_CLASS} flex flex-col gap-1`}>
      <div className="text-muted">{formatTooltipDate(label)}</div>
      <div style={{ color: GAIN_COLOR }}>Assets: {formatUSD(assets)}</div>
      <div style={{ color: LOSS_COLOR }}>Liabilities: {formatUSD(liabilities)}</div>
      <div className="font-semibold">
        Net Worth: {formatUSD(assets - liabilities)}
      </div>
    </div>
  );
}

export default function AssetsLiabilitiesChart({ data, domain, ticks }: Props) {
  if (data.length === 0) {
    return <ChartEmpty>No history yet</ChartEmpty>;
  }

  return (
    <ResponsiveContainer width="100%" height={300}>
      <ComposedChart data={data} margin={CHART_MARGIN}>
        <defs>
          <AreaGradient id="assetsGradient" color={GAIN_COLOR} />
          <AreaGradient id="liabilitiesGradient" color={LOSS_COLOR} />
        </defs>
        <XAxis
          {...TIME_AXIS_PROPS}
          domain={domain ?? ["dataMin", "dataMax"]}
          ticks={ticks}
          tickFormatter={formatMonthTick}
          minTickGap={50}
        />
        <YAxis {...VALUE_AXIS_PROPS} />
        <Tooltip cursor={CURSOR_LINE} content={BreakdownTooltip} />
        <Area
          type="monotone"
          dataKey="assets"
          stroke={GAIN_COLOR}
          strokeWidth={2}
          fill="url(#assetsGradient)"
          dot={false}
          activeDot={{ r: 4, fill: GAIN_COLOR }}
        />
        <Area
          type="monotone"
          dataKey="liabilities"
          stroke={LOSS_COLOR}
          strokeWidth={2}
          fill="url(#liabilitiesGradient)"
          dot={false}
          activeDot={{ r: 4, fill: LOSS_COLOR }}
        />
      </ComposedChart>
    </ResponsiveContainer>
  );
}
