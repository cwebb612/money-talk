"use client";

import { GoalColor } from "../../lib/utils/goals";
import { GOAL_COLOR_OPTIONS } from "./goalTheme";

interface Props {
  value: GoalColor;
  onChange: (color: GoalColor) => void;
}

export default function GoalColorPicker({ value, onChange }: Props) {
  return (
    <div role="group" aria-label="Color" className="flex flex-wrap gap-1.5">
      {GOAL_COLOR_OPTIONS.map((option) => {
        return (
          <button
            key={option.value}
            type="button"
            onClick={() => onChange(option.value)}
            aria-pressed={option.value === value}
            className="flex h-8 items-center gap-1.5 rounded-md border border-border px-2.5 text-xs font-medium transition-colors hover:bg-subtle aria-pressed:border-control aria-pressed:bg-subtle"
          >
            <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: option.swatch }} />
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
