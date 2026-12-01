import { CSSProperties, ReactNode } from "react";

interface CardProps {
  children: ReactNode;
  padded?: boolean;
  className?: string;
  style?: CSSProperties;
}

export default function Card({ children, padded = true, className = "", style }: CardProps) {
  return (
    <div
      className={`rounded-lg border border-border bg-card shadow-card ${padded ? "p-5 tablet:p-6" : ""} ${className}`}
      style={style}
    >
      {children}
    </div>
  );
}

export function CardTitle({ children }: { children: ReactNode }) {
  return <h2 className="text-base font-semibold text-text">{children}</h2>;
}

export function CardHeader({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 min-h-14 px-5 tablet:px-6 py-3 border-b border-border">
      {children}
    </div>
  );
}
