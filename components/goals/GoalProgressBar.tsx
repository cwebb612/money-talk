const MARKERS = [25, 50, 75];

interface Props {
  percent: number;
  label: string;
  color: string;
  markers?: boolean;
  height?: number;
}

export default function GoalProgressBar({ percent, label, color, markers = false, height = 8 }: Props) {
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(percent)}
      className="relative w-full overflow-hidden rounded-full bg-border"
      style={{ height }}
    >
      <div
        className="h-full rounded-full transition-[width] duration-300"
        style={{ width: `${percent}%`, backgroundColor: color }}
      />
      {markers &&
        MARKERS.map((mark) => (
          <span key={mark} aria-hidden className="absolute inset-y-0 w-0.5 bg-card" style={{ left: `${mark}%` }} />
        ))}
    </div>
  );
}
