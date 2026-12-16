import { ReactNode } from "react";

export interface Stat {
  label: string;
  value: string;
  sub?: string | null;
  color: string;
  info?: ReactNode;
}

export default function StatGrid({ stats }: { stats: Stat[] }) {
  return (
    <dl className="mt-5 grid grid-cols-[repeat(auto-fit,minmax(120px,1fr))] gap-x-6 gap-y-4 border-t border-border pt-5">
      {stats.map(({ label, value, sub, color, info }) => (
        <div key={label}>
          <dt className="flex items-center gap-1 text-xs font-medium text-muted">
            {label}
            {info}
          </dt>
          <dd className="mt-1 text-lg font-semibold tabular-nums" style={{ color }}>
            {value}
          </dd>
          {sub && <dd className="text-xs text-muted">{sub}</dd>}
        </div>
      ))}
    </dl>
  );
}
