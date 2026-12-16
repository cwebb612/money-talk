import Link from "next/link";
import Card, { CardHeader, CardTitle } from "../ui/Card";
import { formatUSD } from "../../lib/utils/money";

export interface AllocationSegment {
  id: string;
  name: string;
  value: number;
  color: string;
}

export default function AllocationBar({ segments }: { segments: AllocationSegment[] }) {
  const total = segments.reduce((sum, s) => sum + s.value, 0);
  if (total <= 0) return null;

  const percent = (s: AllocationSegment) => `${((s.value / total) * 100).toFixed(1)}%`;

  return (
    <Card padded={false}>
      <CardHeader>
        <CardTitle>Asset Allocation</CardTitle>
      </CardHeader>
      <div className="m-5 tablet:m-6 flex h-8 gap-0.5">
        {segments.map((s) => (
          <Link
            key={s.id}
            href={`/accounts/${s.id}`}
            aria-label={`${s.name}: ${percent(s)} (${formatUSD(s.value)})`}
            className="group relative first:rounded-l-md last:rounded-r-md motion-safe:transition-transform motion-safe:duration-200 motion-safe:ease-out hover:-translate-y-0.5 focus-visible:-translate-y-0.5"
            style={{ flexGrow: s.value, backgroundColor: s.color }}
          >
            <span aria-hidden className="pointer-events-none absolute left-1/2 top-full z-20 mt-2 w-max -translate-x-1/2 translate-y-1 overlay-surface px-3 py-2 text-xs opacity-0 motion-safe:transition motion-safe:duration-200 motion-safe:ease-out group-hover:translate-y-0 group-hover:opacity-100 group-focus-visible:translate-y-0 group-focus-visible:opacity-100">
              <span className="mb-0.5 block font-medium">{s.name}</span>
              <span className="flex gap-3 tabular-nums">
                <span className="text-muted">{percent(s)}</span>
                <span>{formatUSD(s.value)}</span>
              </span>
            </span>
          </Link>
        ))}
      </div>
    </Card>
  );
}
