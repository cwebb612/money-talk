export interface Stat {
  label: string;
  value: string;
  sub?: string | null;
  color: string;
}

const MIN_COLUMN_WIDTH = 120;

export default function StatGrid({ stats }: { stats: Stat[] }) {
  return (
    <dl
      className="mt-5 grid gap-x-6 gap-y-4 border-t border-border pt-5"
      style={{ gridTemplateColumns: `repeat(auto-fit, minmax(${MIN_COLUMN_WIDTH}px, 1fr))` }}
    >
      {stats.map(({ label, value, sub, color }) => (
        <div key={label}>
          <dt className="text-xs font-medium text-muted">{label}</dt>
          <dd className="mt-1 text-lg font-semibold tabular-nums" style={{ color }}>
            {value}
          </dd>
          {sub && <dd className="text-xs text-muted">{sub}</dd>}
        </div>
      ))}
    </dl>
  );
}
