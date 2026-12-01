"use client";

interface SegmentedOption<T extends string> {
  value: T;
  label: string;
}

interface SegmentedControlProps<T extends string> {
  value: T;
  options: readonly SegmentedOption<T>[];
  onChange: (value: T) => void;
  ariaLabel?: string;
}

export default function SegmentedControl<T extends string>({ value, options, onChange, ariaLabel }: SegmentedControlProps<T>) {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className="flex w-fit flex-wrap gap-0.5 rounded-md border border-border bg-bg p-0.5"
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          onClick={() => onChange(option.value)}
          aria-pressed={option.value === value}
          className="rounded px-2.5 py-1 text-xs font-medium whitespace-nowrap text-muted transition-colors hover:text-text aria-pressed:bg-accent/15 aria-pressed:text-accent"
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
