"use client";

import { useState, useCallback, useMemo } from "react";
import { useRouter } from "next/navigation";
import NetWorthCard from "./NetWorthCard";
import AllocationBar from "./AllocationBar";
import AccountBreakdown from "./AccountBreakdown";
import { AccountSummary } from "../accounts/accountTypes";
import GoalsSummaryCard from "./GoalsSummaryCard";
import { HistoryRecord, buildNetWorthSeries } from "../../lib/utils/netWorth";
import { DashboardGrid, GridModule } from "../ui/DashboardGrid";
import { seriesColor } from "../charts/chartTheme";
import { NoteDTO } from "../../lib/utils/notes";
import { GoalDTO } from "../../lib/utils/goals";

interface Props {
  accounts: AccountSummary[];
  historyEntries: HistoryRecord[];
  notes: NoteDTO[];
  goals: GoalDTO[];
  today: string;
  updatedAt: string;
}

export default function DashboardClient({ accounts, historyEntries, notes, goals, today, updatedAt }: Props) {
  const router = useRouter();
  const [checked, setChecked] = useState<Set<string>>(
    () => new Set(accounts.map((a) => a._id))
  );

  const toggle = useCallback((id: string) => {
    setChecked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const includedAccounts = accounts.filter((a) => checked.has(a._id));

  const netWorth = includedAccounts.reduce(
    (sum, a) => sum + (a.type === "liability" ? -a.currentValue : a.currentValue),
    0
  );

  const chartData = useMemo(() => {
    const includedTypes = new Map(
      includedAccounts.map((a) => [a._id, a.type])
    );
    return buildNetWorthSeries(historyEntries, includedTypes);
  }, [historyEntries, includedAccounts]);

  const assetColors = useMemo(() => {
    const assets = accounts
      .filter((a) => a.type !== "liability" && a.currentValue > 0)
      .sort((a, b) => b.currentValue - a.currentValue);
    return new Map(assets.map((a, i) => [a._id, seriesColor(i)]));
  }, [accounts]);

  const allocation = includedAccounts
    .filter((a) => assetColors.has(a._id))
    .sort((a, b) => a.currentValue - b.currentValue)
    .map((a) => ({ id: a._id, name: a.name, value: a.currentValue, color: assetColors.get(a._id)! }));

  return (
    <DashboardGrid>
      <GridModule>
        <NetWorthCard
          value={netWorth}
          updatedAt={updatedAt}
          chartData={chartData}
          notes={notes}
          onNotesChanged={() => router.refresh()}
        />
      </GridModule>
      <GridModule>
        <AllocationBar segments={allocation} />
      </GridModule>
      <GridModule>
        <AccountBreakdown accounts={accounts} checked={checked} onToggle={toggle} />
      </GridModule>
      {goals.length > 0 && (
        <GridModule>
          <GoalsSummaryCard goals={goals} accounts={accounts} today={today} />
        </GridModule>
      )}
    </DashboardGrid>
  );
}
