import Link from "next/link";
import Card, { CardHeader, CardTitle } from "../ui/Card";
import { TEXT_LINK_CLASS } from "../ui/TextButton";
import GoalProgressBar from "../goals/GoalProgressBar";
import { goalBadge, goalColor } from "../goals/goalTheme";
import { GoalAccount, GoalDTO, formatGoalValue, goalProgress, metricValue } from "../../lib/utils/goals";

interface Props {
  goals: GoalDTO[];
  accounts: GoalAccount[];
  today: string;
}

export default function GoalsSummaryCard({ goals, accounts, today }: Props) {
  return (
    <section aria-label="Goals">
      <Card padded={false}>
        <CardHeader>
          <CardTitle>Goals</CardTitle>
          <Link href="/goals" className={`text-sm ${TEXT_LINK_CLASS}`}>
            View all goals →
          </Link>
        </CardHeader>
        <div className="grid grid-cols-1 tablet:grid-cols-2 desktop:grid-cols-3 gap-1 p-2 tablet:p-3">
          {goals.map((goal) => {
            const progress = goalProgress(goal, metricValue(goal, accounts), today);
            const color = goalColor(goal.color);
            const badge = goalBadge(goal.template);
            return (
              <Link
                key={goal._id}
                href={`/goals#goal-${goal._id}`}
                className="flex min-w-0 flex-col gap-2.5 rounded-md p-3 transition-colors hover:bg-subtle/50"
              >
                <div className="flex items-center justify-between gap-3 text-sm">
                  <span className="flex min-w-0 items-center gap-1.5 font-medium">
                    {badge && <badge.Icon size={14} className="shrink-0" style={{ color }} />}
                    <span className="truncate">{goal.title}</span>
                  </span>
                  <span className="shrink-0 font-semibold tabular-nums">{Math.floor(progress.percent)}%</span>
                </div>
                <GoalProgressBar percent={progress.percent} label={`${goal.title} progress`} height={6} color={color} />
                <span className={`text-xs ${progress.reached ? "text-positive" : "text-muted"}`}>
                  {progress.reached ? "Reached" : `${formatGoalValue(goal.metric, progress.remaining)} to go`}
                </span>
              </Link>
            );
          })}
        </div>
      </Card>
    </section>
  );
}
