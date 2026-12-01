"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChartLine, History, House, NotebookPen, Target } from "lucide-react";

const NAV_LINKS = [
  { href: "/", label: "Home", Icon: House },
  { href: "/analytics", label: "Analytics", Icon: ChartLine },
  { href: "/goals", label: "Goals", Icon: Target },
  { href: "/notes", label: "Notes", Icon: NotebookPen },
  { href: "/history", label: "History", Icon: History },
];

const LINK_CLASS =
  "group flex h-9 items-center rounded-md px-1 min-[22.5rem]:px-1.5 phone:px-2 tablet:px-3 text-sm font-medium text-muted transition-colors hover:bg-subtle hover:text-text aria-[current=page]:bg-accent/15 aria-[current=page]:text-accent";

const LABEL_CLASS =
  "hidden desktop:grid grid-cols-[0fr] transition-[grid-template-columns] duration-300 ease-out group-data-open:grid-cols-[1fr] group-focus-visible:grid-cols-[1fr] group-aria-[current=page]:grid-cols-[1fr]";

const OPEN_DELAY_MS = 120;

function useHoverLabels() {
  const [open, setOpen] = useState<number[]>([]);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  function enter(index: number) {
    clearTimeout(timer.current);
    setOpen((current) => current.filter((i) => i >= index));
    timer.current = setTimeout(() => setOpen((current) => [...current, index]), OPEN_DELAY_MS);
  }

  function leave() {
    clearTimeout(timer.current);
    setOpen([]);
  }

  return { open, enter, leave };
}

export default function MainNav() {
  const pathname = usePathname();
  const { open, enter, leave } = useHoverLabels();

  return (
    <nav aria-label="Main" onMouseLeave={leave} className="flex min-[22.5rem]:gap-1 tablet:gap-2">
      {NAV_LINKS.map(({ href, label, Icon }, index) => (
        <Link
          key={href}
          href={href}
          aria-label={label}
          aria-current={pathname === href ? "page" : undefined}
          data-open={open.includes(index) || undefined}
          onMouseEnter={() => enter(index)}
          className={LINK_CLASS}
        >
          <Icon size={16} className="shrink-0" />
          <span className={LABEL_CLASS}>
            <span className="min-w-0 overflow-hidden whitespace-nowrap">
              <span className="pl-2">{label}</span>
            </span>
          </span>
        </Link>
      ))}
    </nav>
  );
}
