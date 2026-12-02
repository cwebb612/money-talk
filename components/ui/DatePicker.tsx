"use client";

import { KeyboardEvent, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import IconButton from "./IconButton";
import TextButton from "./TextButton";
import { formatDate } from "../../lib/utils/format";
import { todayString } from "../../lib/utils/filters";
import {
  MONTH_LABELS,
  MonthRef,
  WEEKDAY_LABELS,
  addDays,
  addMonthsClamped,
  clampDate,
  formatLongDate,
  formatMonthTitle,
  isWithinRange,
  monthGrid,
  monthOf,
  shiftMonth,
  toDateString,
  weekdayOf,
} from "../../lib/utils/calendar";

const POPOVER_WIDTH = 288;
const GAP = 4;
const EDGE = 8;

const DAY_KEY_STEPS: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };

interface DatePickerProps {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  min?: string;
  max?: string;
  placeholder?: string;
  clearable?: boolean;
}

interface Position {
  top: number;
  left: number;
}

export default function DatePicker({ id, value, onChange, min, max, placeholder = "Pick a date", clearable = false }: DatePickerProps) {
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<"days" | "months">("days");
  const [shown, setShown] = useState<MonthRef>(() => monthOf(value || todayString()));
  const [focused, setFocused] = useState(value || todayString());
  const [position, setPosition] = useState<Position | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const focusPending = useRef(false);

  const today = todayString();
  const todayAllowed = isWithinRange(today, min, max);

  function openPicker() {
    const start = clampDate(value || today, min, max);
    setShown(monthOf(start));
    setFocused(start);
    setView("days");
    setPosition(null);
    focusPending.current = true;
    setOpen(true);
  }

  function close(returnFocus = true) {
    setOpen(false);
    if (returnFocus) triggerRef.current?.focus();
  }

  function choose(date: string) {
    onChange(date);
    close();
  }

  useLayoutEffect(() => {
    if (!open) return;
    function place() {
      const trigger = triggerRef.current?.getBoundingClientRect();
      const height = popoverRef.current?.offsetHeight ?? 0;
      if (!trigger) return;
      const fitsBelow = trigger.bottom + GAP + height <= window.innerHeight - EDGE;
      const top = fitsBelow || trigger.top - GAP - height < EDGE ? trigger.bottom + GAP : trigger.top - GAP - height;
      const left = Math.max(EDGE, Math.min(trigger.left, window.innerWidth - POPOVER_WIDTH - EDGE));
      setPosition({ top, left });
    }
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open, view]);

  useEffect(() => {
    if (!open) return;
    function handleMouseDown(e: MouseEvent) {
      const target = e.target as Node;
      if (!triggerRef.current?.contains(target) && !popoverRef.current?.contains(target)) close(false);
    }
    document.addEventListener("mousedown", handleMouseDown);
    return () => document.removeEventListener("mousedown", handleMouseDown);
  }, [open]);

  const placed = position !== null;

  useEffect(() => {
    if (!open || !placed || !focusPending.current) return;
    focusPending.current = false;
    const selector = view === "days" ? `[data-date="${focused}"]` : `[data-month="${shown.month}"]`;
    popoverRef.current?.querySelector<HTMLButtonElement>(selector)?.focus();
  }, [open, placed, view, focused, shown.month]);

  function moveFocus(date: string) {
    const next = clampDate(date, min, max);
    focusPending.current = true;
    setFocused(next);
    setShown(monthOf(next));
  }

  function handleDayKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    const step = DAY_KEY_STEPS[e.key];
    if (step) {
      e.preventDefault();
      moveFocus(addDays(focused, step));
    } else if (e.key === "PageUp" || e.key === "PageDown") {
      e.preventDefault();
      const months = (e.key === "PageUp" ? -1 : 1) * (e.shiftKey ? 12 : 1);
      moveFocus(addMonthsClamped(focused, months));
    } else if (e.key === "Home" || e.key === "End") {
      e.preventDefault();
      const weekday = weekdayOf(focused);
      moveFocus(addDays(focused, e.key === "Home" ? -weekday : 6 - weekday));
    }
  }

  function handlePopoverKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      if (view === "months") setView("days");
      else close();
    } else if (e.key === "Tab") {
      trapTab(e);
    }
  }

  function trapTab(e: KeyboardEvent<HTMLDivElement>) {
    const items = popoverRef.current?.querySelectorAll<HTMLElement>('button:not(:disabled):not([tabindex="-1"])');
    if (!items?.length) return;
    const edge = e.shiftKey ? items[0] : items[items.length - 1];
    if (document.activeElement !== edge) return;
    e.preventDefault();
    (e.shiftKey ? items[items.length - 1] : items[0]).focus();
  }

  function toggleView() {
    focusPending.current = true;
    setView(view === "days" ? "months" : "days");
  }

  function monthAllowed(month: number): boolean {
    const first = toDateString(shown.year, month, 1);
    const last = toDateString(shown.year, month + 1, 0);
    return (!min || last >= min) && (!max || first <= max);
  }

  function pickMonth(month: number) {
    focusPending.current = true;
    setShown({ year: shown.year, month });
    setFocused(clampDate(toDateString(shown.year, month, 1), min, max));
    setView("days");
  }

  const step = view === "days" ? 1 : 12;
  const viewMonth = view === "days" ? shown.month : 0;
  const prevDisabled = !!min && toDateString(shown.year, viewMonth, 1) <= min;
  const nextDisabled = !!max && toDateString(shown.year, viewMonth + step, 1) > max;
  const selectedMonth = value ? monthOf(value) : null;

  function stepShown(delta: number) {
    setShown(shiftMonth(shown, delta));
    if (view === "days") setFocused(clampDate(addMonthsClamped(focused, delta), min, max));
  }

  const popover = (
    <div
      ref={popoverRef}
      role="dialog"
      aria-label="Choose a date"
      onKeyDown={handlePopoverKeyDown}
      style={{ top: position?.top ?? 0, left: position?.left ?? 0, width: POPOVER_WIDTH, visibility: position ? "visible" : "hidden" }}
      className="overlay-surface fixed z-200 p-3"
    >
      <div className="mb-2 flex items-center justify-between gap-1">
        <IconButton
          label={view === "days" ? "Previous month" : "Previous year"}
          onClick={() => stepShown(-step)}
          disabled={prevDisabled}
        >
          <ChevronLeft size={16} />
        </IconButton>
        <button
          type="button"
          onClick={toggleView}
          aria-label={view === "days" ? "Choose month and year" : "Back to days"}
          className="flex items-center gap-1 rounded-md px-2 py-1 text-sm font-semibold transition-colors hover:bg-subtle"
        >
          {view === "days" ? formatMonthTitle(shown) : shown.year}
          <ChevronDown size={14} className={`text-muted transition-transform ${view === "months" ? "rotate-180" : ""}`} />
        </button>
        <IconButton
          label={view === "days" ? "Next month" : "Next year"}
          onClick={() => stepShown(step)}
          disabled={nextDisabled}
        >
          <ChevronRight size={16} />
        </IconButton>
      </div>

      {view === "days" ? (
        <div onKeyDown={handleDayKeyDown}>
          <div aria-hidden className="grid grid-cols-7 text-center">
            {WEEKDAY_LABELS.map((label) => (
              <span key={label} className="py-1 text-xs font-medium text-muted">
                {label}
              </span>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-0.5">
            {monthGrid(shown).map((date) => {
              const inMonth = monthOf(date).month === shown.month;
              const selected = date === value;
              const allowed = isWithinRange(date, min, max);
              return (
                <button
                  key={date}
                  type="button"
                  data-date={date}
                  tabIndex={date === focused ? 0 : -1}
                  disabled={!allowed}
                  aria-pressed={selected}
                  aria-current={date === today ? "date" : undefined}
                  aria-label={formatLongDate(date)}
                  onClick={() => choose(date)}
                  className={`flex h-9 items-center justify-center rounded-md text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-30 ${
                    selected
                      ? "bg-primary font-semibold text-on-primary"
                      : `enabled:hover:bg-subtle ${date === today ? "font-semibold text-accent ring-1 ring-inset ring-accent/40" : inMonth ? "" : "text-muted/60"}`
                  }`}
                >
                  {Number(date.slice(8))}
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-1">
          {MONTH_LABELS.map((label, month) => {
            const current = selectedMonth?.year === shown.year && selectedMonth.month === month;
            return (
              <button
                key={label}
                type="button"
                data-month={month}
                disabled={!monthAllowed(month)}
                aria-pressed={current}
                onClick={() => pickMonth(month)}
                className="rounded-md py-2.5 text-sm transition-colors enabled:hover:bg-subtle disabled:cursor-not-allowed disabled:opacity-30 aria-pressed:bg-primary aria-pressed:font-semibold aria-pressed:text-on-primary"
              >
                {label}
              </button>
            );
          })}
        </div>
      )}

      <div className="mt-2 flex items-center justify-between border-t border-border pt-2">
        <TextButton onClick={() => choose(today)} disabled={!todayAllowed} className="text-sm disabled:opacity-30 disabled:no-underline">
          Today
        </TextButton>
        {clearable && value && (
          <TextButton onClick={() => choose("")}>Clear</TextButton>
        )}
      </div>
    </div>
  );

  return (
    <>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        onClick={() => (open ? close() : openPicker())}
        aria-haspopup="dialog"
        aria-expanded={open}
        className="field-control flex h-9 items-center justify-between gap-2 px-3 text-left"
      >
        <span className={`truncate ${value ? "" : "text-muted"}`}>{value ? formatDate(value) : placeholder}</span>
        <CalendarDays size={16} className="shrink-0 text-muted" />
      </button>
      {open && createPortal(popover, document.body)}
    </>
  );
}
