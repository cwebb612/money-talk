"use client";

import Button from "../ui/Button";
import Drawer from "../ui/Drawer";
import { goalBadge, goalColor } from "./goalTheme";
import { GoalSuggestion, SUGGESTION_GROUPS } from "../../lib/utils/goals";

interface Props {
  open: boolean;
  suggestions: GoalSuggestion[];
  onClose: () => void;
  onPick: (suggestion: GoalSuggestion) => void;
}

export default function SuggestionsDrawer({ open, suggestions, onClose, onPick }: Props) {
  const groups = SUGGESTION_GROUPS.map((group) => ({ group, items: suggestions.filter((s) => s.group === group) })).filter(
    (g) => g.items.length > 0
  );

  return (
    <Drawer open={open} onClose={onClose} title="Suggested goals">
      {groups.length === 0 ? (
        <p className="text-sm text-muted">
          You already use every suggested goal.
        </p>
      ) : (
        <div className="flex flex-col gap-5">
          {groups.map(({ group, items }) => (
            <section key={group} aria-label={group}>
              <h3 className="mb-1 text-xs font-medium text-muted">{group}</h3>
              <ul className="divide-y divide-border border-y border-border">
                {items.map((suggestion) => {
                  const badge = goalBadge(suggestion.key);
                  return (
                    <li
                      key={suggestion.key}
                      className="flex items-center justify-between gap-3 py-3"
                    >
                      <div className="min-w-0">
                        <p className="flex items-center gap-1.5 text-sm font-medium">
                          {badge && <badge.Icon size={14} style={{ color: goalColor(suggestion.draft.color) }} />}
                          {suggestion.title}
                        </p>
                        <p className="mt-0.5 text-xs text-muted">
                          {suggestion.description}
                        </p>
                      </div>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => onPick(suggestion)}
                        aria-label={`Use ${suggestion.title}`}
                      >
                        Add
                      </Button>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}
    </Drawer>
  );
}
