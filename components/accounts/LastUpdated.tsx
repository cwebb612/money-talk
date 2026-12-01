import { formatTooltipDate } from "../charts/chartFormat";
import { dateToTimestamp } from "../../lib/utils/monthWindow";

const STALE_AFTER_MS = 30 * 24 * 60 * 60 * 1000;

function isStale(timestamp: number): boolean {
  return Date.now() - timestamp > STALE_AFTER_MS;
}

export default function LastUpdated({ date }: { date: string | null | undefined }) {
  if (!date) return null;
  const timestamp = dateToTimestamp(date);
  return (
    <p className={`text-xs ${isStale(timestamp) ? "text-warning" : "text-muted"}`}>{formatTooltipDate(timestamp)}</p>
  );
}
