"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import Button from "../ui/Button";
import Card, { CardTitle } from "../ui/Card";
import FormError from "../ui/FormError";
import Popconfirm from "../ui/Popconfirm";
import { deleteGoal, updateGoal } from "./goalApi";
import { formatTooltipDate } from "../charts/chartFormat";
import { dateToTimestamp } from "../../lib/utils/monthWindow";
import { GoalDTO } from "../../lib/utils/goals";

interface Props {
  goals: GoalDTO[];
  onChanged: () => void;
}

export default function ClosedGoalsCard({ goals, onChanged }: Props) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");

  async function run(action: () => Promise<unknown>) {
    setError("");
    try {
      await action();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      onChanged();
    }
  }

  return (
    <Card>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="w-full flex items-center justify-between text-left"
      >
        <CardTitle>Completed and archived ({goals.length})</CardTitle>
        <span className="text-muted">{open ? <ChevronUp size={18} /> : <ChevronDown size={18} />}</span>
      </button>

      {open && (
        <ul className="mt-4 divide-y divide-border border-t border-border">
          {goals.map((goal) => (
            <li
              key={goal._id}
              className="flex items-center justify-between gap-3 py-3 last:pb-0"
            >
              <div className="min-w-0">
                <p className="text-sm font-medium truncate">
                  {goal.title}
                </p>
                <p className="text-xs text-muted">
                  {goal.status === "achieved" && goal.achievedAt
                    ? `Completed ${formatTooltipDate(dateToTimestamp(goal.achievedAt))}`
                    : "Archived"}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => run(() => updateGoal(goal._id, { status: "active" }))}
                >
                  Reopen
                </Button>
                <Popconfirm
                  title="Delete this goal?"
                  onConfirm={() => run(() => deleteGoal(goal._id))}
                >
                  <Button variant="dangerOutline" size="sm">
                    Delete
                  </Button>
                </Popconfirm>
              </div>
            </li>
          ))}
        </ul>
      )}
      <FormError message={error} />
    </Card>
  );
}
