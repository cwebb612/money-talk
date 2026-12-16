"use client";

import { KeyboardEvent, useRef, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import IconButton from "./IconButton";
import TextButton from "./TextButton";
import { useClickOutside } from "./useClickOutside";
import { todayString } from "../../lib/utils/filters";
import {
  MONTH_LABELS,
  MonthRange,
  formatMonthRange,
  formatShortMonth,
  monthOf,
  orderedMonthRange,
  toMonthString,
} from "../../lib/utils/calendar";

interface MonthRangePickerProps {
  id?: string;
  value: MonthRange | null;
  onChange: (value: MonthRange | null) => void;
}

export default function MonthRangePicker({ id, value, onChange }: MonthRangePickerProps) {
  const [open, setOpen] = useState(false);
  const [year, setYear] = useState(0);
  const [start, setStart] = useState<string | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const currentMonth = todayString().slice(0, 7);
  const currentYear = monthOf(currentMonth).year;

  useClickOutside(rootRef, open, () => setOpen(false));

  function openPicker() {
    setYear(monthOf(value?.to ?? currentMonth).year);
    setStart(null);
    setHovered(null);
    setOpen(true);
  }

  function close() {
    setOpen(false);
    triggerRef.current?.focus();
  }

  function pick(month: string) {
    if (!start) {
      setStart(month);
      return;
    }
    onChange(orderedMonthRange(start, month));
    close();
  }

  function clear() {
    onChange(null);
    close();
  }

  function handleKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key !== "Escape") return;
    e.preventDefault();
    e.stopPropagation();
    close();
  }

  const shown = start ? orderedMonthRange(start, hovered ?? start) : value;

  function monthClass(month: string): string {
    if (month === shown?.from || month === shown?.to) return "bg-primary font-semibold text-on-primary";
    if (shown && month > shown.from && month < shown.to) return "bg-accent/15";
    return "enabled:hover:bg-subtle";
  }

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={triggerRef}
        id={id}
        type="button"
        onClick={() => (open ? close() : openPicker())}
        aria-haspopup="dialog"
        aria-expanded={open}
        className="field-control flex h-9 w-full items-center justify-between gap-2 px-3 text-left"
      >
        <span className="truncate">{value ? formatMonthRange(value) : "All time"}</span>
        <CalendarDays size={16} className="shrink-0 text-muted" />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Choose a month range"
          onKeyDown={handleKeyDown}
          className="overlay-surface absolute left-0 top-full z-30 mt-1 w-72 p-3"
        >
          <div className="mb-1 flex items-center justify-between gap-1">
            <IconButton label="Previous year" onClick={() => setYear(year - 1)}>
              <ChevronLeft size={16} />
            </IconButton>
            <span className="text-sm font-semibold">{year}</span>
            <IconButton label="Next year" onClick={() => setYear(year + 1)} disabled={year >= currentYear}>
              <ChevronRight size={16} />
            </IconButton>
          </div>

          <p aria-live="polite" className="mb-2 text-center text-xs text-muted">
            {start ? `From ${formatShortMonth(start)}. Pick the end month.` : "Pick the start month."}
          </p>

          <div className="grid grid-cols-3 gap-1" onMouseLeave={() => setHovered(null)}>
            {MONTH_LABELS.map((label, index) => {
              const month = toMonthString({ year, month: index });
              return (
                <button
                  key={month}
                  type="button"
                  disabled={month > currentMonth}
                  aria-label={formatShortMonth(month)}
                  aria-pressed={month === start}
                  onClick={() => pick(month)}
                  onMouseEnter={() => setHovered(month)}
                  onFocus={() => setHovered(month)}
                  className={`rounded-md py-2.5 text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-30 ${monthClass(month)}`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          <div className="mt-2 flex justify-end border-t border-border pt-2">
            <TextButton onClick={clear}>All time</TextButton>
          </div>
        </div>
      )}
    </div>
  );
}
