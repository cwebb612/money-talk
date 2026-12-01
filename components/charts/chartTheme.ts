import { formatCompactUSD } from "../../lib/utils/money";

export const BRAND_COLOR = "var(--color-accent)";
export const CONTRIBUTION_COLOR = "var(--color-chart-6)";
export const NEUTRAL_COLOR = "var(--color-muted)";
export const GAIN_COLOR = "var(--color-positive)";
export const LOSS_COLOR = "var(--color-negative)";

const SERIES_COUNT = 8;

export function seriesColor(index: number): string {
  return `var(--color-chart-${(index % SERIES_COUNT) + 1})`;
}

export function changeColor(change: number | null): string {
  if (change === null || change === 0) return NEUTRAL_COLOR;
  return change > 0 ? GAIN_COLOR : LOSS_COLOR;
}

export const CURSOR_LINE = { stroke: "var(--color-control)", strokeWidth: 1 };

export const TOOLTIP_CLASS = "overlay-surface px-3 py-2 text-xs";

export const TOOLTIP_PROPS = {
  contentStyle: {
    backgroundColor: "var(--color-raised)",
    border: "1px solid var(--color-border)",
    borderRadius: "var(--radius-md)",
    boxShadow: "var(--shadow-overlay)",
    padding: "8px 12px",
    fontSize: 12,
  },
  labelStyle: { color: "var(--color-muted)" },
  itemStyle: { color: "var(--color-text)", padding: 0 },
  cursor: CURSOR_LINE,
};

export const CHART_MARGIN = { top: 8, right: 8, bottom: 0, left: 0 };

export const AXIS_PROPS = {
  tick: { fill: "var(--color-muted)", fontSize: 11 },
  axisLine: false,
  tickLine: false,
};

export const TIME_AXIS_PROPS = {
  ...AXIS_PROPS,
  dataKey: "timestamp",
  type: "number",
  scale: "time",
} as const;

export const VALUE_AXIS_PROPS = {
  ...AXIS_PROPS,
  tickFormatter: formatCompactUSD,
  width: 60,
};
