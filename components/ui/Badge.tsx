import { ReactNode } from "react";

export default function Badge({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex items-center rounded bg-subtle px-1.5 py-0.5 text-xs font-medium text-muted">
      {children}
    </span>
  );
}
