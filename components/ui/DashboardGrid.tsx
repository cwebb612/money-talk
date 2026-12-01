import { ReactNode } from "react";

// Single stacked column below `desktop` (mobile); 12-column grid at `desktop` and up (desktop).

type PageWidth = "full" | "content" | "narrow";

const PAGE_WIDTHS: Record<PageWidth, string> = {
  full: "max-w-2xl desktop:max-w-7xl",
  content: "max-w-2xl desktop:max-w-5xl",
  narrow: "max-w-2xl",
};

interface PageContainerProps {
  children: ReactNode;
  width?: PageWidth;
}

export function PageContainer({ children, width = "full" }: PageContainerProps) {
  return (
    <div className={`${PAGE_WIDTHS[width]} mx-auto px-4 tablet:px-6 desktop:px-8 py-6 desktop:py-8`}>{children}</div>
  );
}

interface DashboardGridProps {
  children: ReactNode;
  className?: string;
}

export function DashboardGrid({ children, className = "" }: DashboardGridProps) {
  return (
    <div className={`grid grid-cols-1 desktop:grid-cols-12 gap-6 items-start ${className}`}>
      {children}
    </div>
  );
}

export type ModuleSpan = "full" | "main" | "side" | "half";

const SPAN_CLASSES: Record<ModuleSpan, string> = {
  full: "desktop:col-span-12",
  main: "desktop:col-span-7 xl:col-span-8",
  side: "desktop:col-span-5 xl:col-span-4",
  half: "desktop:col-span-6",
};

interface GridModuleProps {
  children: ReactNode;
  span?: ModuleSpan;
  stretch?: boolean;
}

// `min-w-0` lets charts shrink inside the grid track instead of overflowing it.
export function GridModule({ children, span = "full", stretch = false }: GridModuleProps) {
  const stretchClasses = stretch ? "desktop:self-stretch desktop:*:flex-1" : "";
  return (
    <div className={`flex flex-col gap-6 min-w-0 ${SPAN_CLASSES[span]} ${stretchClasses}`}>
      {children}
    </div>
  );
}
