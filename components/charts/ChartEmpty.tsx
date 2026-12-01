import { ReactNode } from "react";

export default function ChartEmpty({ children, className = "h-48" }: { children: ReactNode; className?: string }) {
  return (
    <div className={`flex items-center justify-center rounded-md bg-bg text-sm text-muted ${className}`}>{children}</div>
  );
}
