"use client";

import { PieChart, Pie, PieSectorShapeProps, Tooltip, ResponsiveContainer, Sector } from "recharts";
import CollapsibleCard from "../ui/CollapsibleCard";
import { formatUSD } from "../../lib/utils/money";
import { TOOLTIP_PROPS, seriesColor } from "./chartTheme";

interface Props {
  title: string;
  data: { name: string; value: number }[];
}

function ColoredSector(props: PieSectorShapeProps) {
  return <Sector {...props} fill={seriesColor(props.index)} />;
}

export default function BreakdownCard({ title, data }: Props) {
  if (data.length === 0) return null;

  const total = data.reduce((sum, d) => sum + d.value, 0);

  return (
    <CollapsibleCard title={title}>
      <ResponsiveContainer width="100%" height={220}>
        <PieChart>
          <Pie
            data={data}
            cx="50%"
            cy="50%"
            innerRadius={62}
            outerRadius={90}
            dataKey="value"
            stroke="var(--color-card)"
            strokeWidth={2}
            shape={ColoredSector}
          />
          <Tooltip {...TOOLTIP_PROPS} formatter={(val, key) => [formatUSD(val as number), key]} />
        </PieChart>
      </ResponsiveContainer>

      <ul className="mt-4 divide-y divide-border">
        {data.map((d, i) => (
          <li key={d.name} className="flex items-center justify-between gap-3 py-2 text-sm">
            <span className="flex min-w-0 items-center gap-2">
              <span className="size-2.5 shrink-0 rounded-sm" style={{ backgroundColor: seriesColor(i) }} />
              <span className="min-w-0 break-words">{d.name}</span>
            </span>
            <span className="flex shrink-0 gap-3 tabular-nums">
              <span className="text-muted">{((d.value / total) * 100).toFixed(1)}%</span>
              <span>{formatUSD(d.value)}</span>
            </span>
          </li>
        ))}
      </ul>
    </CollapsibleCard>
  );
}
