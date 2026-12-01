import { Crown, Gem, LucideIcon } from "lucide-react";
import { BRAND_COLOR } from "../charts/chartTheme";
import { GoalColor } from "../../lib/utils/goals";

export interface GoalBadge {
  label: string;
  Icon: LucideIcon;
}

export const GOAL_COLOR_OPTIONS: { value: GoalColor; label: string; swatch: string }[] = [
  { value: "default", label: "Default", swatch: BRAND_COLOR },
  { value: "red", label: "Red", swatch: "var(--color-goal-red)" },
  { value: "blue", label: "Blue", swatch: "var(--color-goal-blue)" },
  { value: "green", label: "Green", swatch: "var(--color-goal-green)" },
  { value: "pink", label: "Pink", swatch: "var(--color-goal-pink)" },
];

const BADGES: Record<string, GoalBadge> = {
  millionaire: { label: "Millionaire", Icon: Gem },
  billionaire: { label: "Billionaire", Icon: Crown },
};

export function goalColor(color: GoalColor): string {
  return (GOAL_COLOR_OPTIONS.find((option) => option.value === color) ?? GOAL_COLOR_OPTIONS[0]).swatch;
}

export function goalBadge(template: string | null): GoalBadge | null {
  return template ? BADGES[template] ?? null : null;
}

export function themedCardStyle(color: GoalColor) {
  if (color === "default") return undefined;
  return { borderColor: `color-mix(in srgb, ${goalColor(color)} 50%, var(--color-border))` };
}
