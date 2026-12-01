"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Lightbulb } from "lucide-react";
import Button from "../ui/Button";
import Card from "../ui/Card";
import { PageContainer } from "../ui/DashboardGrid";
import PageHeader from "../ui/PageHeader";
import Modal from "../ui/Modal";
import GoalCard from "./GoalCard";
import GoalForm from "./GoalForm";
import SuggestionsDrawer from "./SuggestionsDrawer";
import ClosedGoalsCard from "./ClosedGoalsCard";
import { HistoryRecord } from "../../lib/utils/netWorth";
import { createGoal, deleteGoal, reorderGoals, updateGoal } from "./goalApi";
import { GoalAccount, GoalDTO, GoalFields, buildMetricSeries, emptyGoalFields, goalFieldsOf, suggestGoals } from "../../lib/utils/goals";

interface Props {
  goals: GoalDTO[];
  accounts: GoalAccount[];
  historyEntries: HistoryRecord[];
  today: string;
}

type FormState = { mode: "closed" } | { mode: "create"; initial: GoalFields; key: string } | { mode: "edit"; goal: GoalDTO };

export default function GoalsClient({ goals, accounts, historyEntries, today }: Props) {
  const router = useRouter();
  const [form, setForm] = useState<FormState>({ mode: "closed" });
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);

  const active = goals.filter((g) => g.status === "active");
  const closed = goals.filter((g) => g.status !== "active");
  const accountTypes = useMemo(() => new Map(accounts.map((a) => [a._id, a.type])), [accounts]);
  const suggestions = useMemo(() => {
    const netWorthHistory = buildMetricSeries({ metric: "netWorth", accountIds: [] }, historyEntries, accountTypes);
    return suggestGoals(accounts, goals, netWorthHistory, today);
  }, [accounts, goals, historyEntries, accountTypes, today]);

  function refresh() {
    router.refresh();
  }

  function closeForm() {
    setForm({ mode: "closed" });
  }

  async function move(index: number, direction: -1 | 1) {
    const ids = active.map((g) => g._id);
    [ids[index], ids[index + direction]] = [ids[index + direction], ids[index]];
    try {
      await reorderGoals(ids);
    } finally {
      refresh();
    }
  }

  async function closeAfter(action: () => Promise<unknown>) {
    await action();
    closeForm();
    refresh();
  }

  async function save(fields: GoalFields) {
    if (form.mode === "edit") await updateGoal(form.goal._id, fields);
    else await createGoal(fields);
    closeForm();
    refresh();
  }

  return (
    <PageContainer width="content">
      <PageHeader
        title="Goals"
        showBack
        actions={
          <>
            <Button variant="secondary" onClick={() => setSuggestionsOpen(true)}>
              <Lightbulb size={14} />
              Suggestions
            </Button>
            <Button onClick={() => setForm({ mode: "create", initial: emptyGoalFields(), key: "new" })}>+ New Goal</Button>
          </>
        }
      />

      <div className="flex flex-col gap-6">
        {active.length === 0 && (
          <Card>
            <p className="py-6 text-center text-sm text-muted">
              No active goals. Add a goal, or open Suggestions for a ready-made one.
            </p>
          </Card>
        )}

        {active.map((goal, index) => (
          <GoalCard
            key={goal._id}
            goal={goal}
            accounts={accounts}
            historyEntries={historyEntries}
            accountTypes={accountTypes}
            today={today}
            canMoveUp={index > 0}
            canMoveDown={index < active.length - 1}
            onMove={(direction) => move(index, direction)}
            onEdit={() => setForm({ mode: "edit", goal })}
            onChanged={refresh}
          />
        ))}

        {closed.length > 0 && <ClosedGoalsCard goals={closed} onChanged={refresh} />}
      </div>

      <SuggestionsDrawer
        open={suggestionsOpen}
        suggestions={suggestions}
        onClose={() => setSuggestionsOpen(false)}
        onPick={(suggestion) => {
          setSuggestionsOpen(false);
          setForm({ mode: "create", initial: suggestion.draft, key: suggestion.key });
        }}
      />

      <Modal open={form.mode !== "closed"} onClose={closeForm} title={form.mode === "edit" ? "Edit goal" : "New goal"}>
        {form.mode !== "closed" && (
          <GoalForm
            key={form.mode === "edit" ? form.goal._id : form.key}
            initial={form.mode === "edit" ? goalFieldsOf(form.goal) : form.initial}
            accounts={accounts}
            submitLabel={form.mode === "edit" ? "Save Changes" : "Add Goal"}
            onSubmit={save}
            onCancel={closeForm}
            onComplete={form.mode === "edit" ? () => closeAfter(() => updateGoal(form.goal._id, { status: "achieved" })) : undefined}
            onArchive={form.mode === "edit" ? () => closeAfter(() => updateGoal(form.goal._id, { status: "archived" })) : undefined}
            onDelete={form.mode === "edit" ? () => closeAfter(() => deleteGoal(form.goal._id)) : undefined}
          />
        )}
      </Modal>
    </PageContainer>
  );
}
