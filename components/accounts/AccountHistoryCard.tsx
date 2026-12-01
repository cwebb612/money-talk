"use client";

import { useCallback, useEffect, useState } from "react";
import Card, { CardTitle } from "../ui/Card";
import TextButton from "../ui/TextButton";
import HistoryListItem from "../history/HistoryListItem";
import HistoryEditDrawer, { EditableHistory } from "../history/HistoryEditDrawer";
import { AccountType } from "../../lib/db/models/account";
import { Holding } from "./HoldingsEditor";

interface HistoryEntry {
  _id: string;
  value: number;
  holdings: Holding[];
  date: string;
  recordedAt: string;
}

interface AccountHistoryCardProps {
  accountId: string;
  accountType: AccountType;
  onChanged: () => void;
}

const WINDOW_STEPS = [3, 6, 12] as const;

export default function AccountHistoryCard({ accountId, accountType, onChanged }: AccountHistoryCardProps) {
  const [stepIndex, setStepIndex] = useState(0);
  const [entries, setEntries] = useState<HistoryEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<EditableHistory | null>(null);

  const months = stepIndex < WINDOW_STEPS.length ? WINDOW_STEPS[stepIndex] : "all";

  const fetchEntries = useCallback(() => {
    fetch(`/api/accounts/${accountId}/history-entries?months=${months}`)
      .then((r) => r.json())
      .then((data: HistoryEntry[]) => setEntries(data))
      .finally(() => setLoading(false));
  }, [accountId, months]);

  useEffect(() => {
    fetchEntries();
  }, [fetchEntries]);

  function handleEdit(entry: HistoryEntry) {
    setEditing({
      _id: entry._id,
      accountId,
      accountType,
      date: entry.date,
      value: entry.value,
      holdings: entry.holdings,
    });
  }

  function handleSaved() {
    setEditing(null);
    fetchEntries();
    onChanged();
  }

  function handleDeleted() {
    setEditing(null);
    fetchEntries();
    onChanged();
  }

  return (
    <Card>
      <CardTitle>History</CardTitle>

      {loading && entries.length === 0 ? (
        <p className="mt-3 text-sm text-muted">
          Loading…
        </p>
      ) : entries.length === 0 ? (
        <p className="mt-3 text-sm text-muted">
          No history in this range.
        </p>
      ) : (
        <div className="mt-2 divide-y divide-border">
          {entries.map((entry) => (
            <HistoryListItem
              key={entry._id}
              date={entry.date}
              value={entry.value}
              onEdit={() => handleEdit(entry)}
            />
          ))}
        </div>
      )}

      {months !== "all" && (
        <TextButton onClick={() => setStepIndex((i) => i + 1)} className="mt-3 text-sm">
          Show more
        </TextButton>
      )}

      <HistoryEditDrawer
        entry={editing}
        onClose={() => setEditing(null)}
        onSaved={handleSaved}
        onDeleted={handleDeleted}
      />
    </Card>
  );
}
