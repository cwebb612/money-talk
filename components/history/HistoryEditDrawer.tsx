"use client";

import { useId, useState } from "react";
import Drawer from "../ui/Drawer";
import Popconfirm from "../ui/Popconfirm";
import Button from "../ui/Button";
import Field from "../ui/Field";
import FormError from "../ui/FormError";
import Input from "../ui/Input";
import HoldingsEditor, { Holding } from "../accounts/HoldingsEditor";
import { AccountType } from "../../lib/db/models/account";
import { parseNumeric, formatNumeric } from "../../lib/utils/money";

export interface EditableHistoryEntry {
  _id: string;
  accountId: string;
  accountType: AccountType;
  accountName?: string;
  date: string;
  value: number;
  holdings: Holding[];
}

interface HistoryEditDrawerProps {
  entry: EditableHistoryEntry | null;
  onClose: () => void;
  onChanged: () => void;
}

export default function HistoryEditDrawer({ entry, onClose, onChanged }: HistoryEditDrawerProps) {
  const valueId = useId();
  const [valueStr, setValueStr] = useState("");
  const [holdings, setHoldings] = useState<Holding[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [loadedEntry, setLoadedEntry] = useState<EditableHistoryEntry | null>(null);

  if (entry !== loadedEntry) {
    setLoadedEntry(entry);
    if (entry) {
      setValueStr(formatNumeric(entry.value));
      setHoldings(entry.holdings);
      setError("");
    }
  }

  if (!entry) return null;

  const isInvestment = entry.accountType === "investment";
  const [y, m, d] = entry.date.split("-").map(Number);
  const formattedDate = new Date(y, m - 1, d).toLocaleDateString(undefined, {
    month: "long",
    day: "numeric",
    year: "numeric",
  });

  async function handleSave() {
    setError("");
    setSaving(true);
    try {
      const body = isInvestment ? { holdings } : { value: parseNumeric(valueStr) };
      const res = await fetch(`/api/history/entry/${entry!._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        throw new Error(json.error ?? "Failed to save history entry");
      }
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    setError("");
    try {
      const res = await fetch(`/api/history/entry/${entry!._id}`, { method: "DELETE" });
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        throw new Error(json.error ?? "Failed to delete history entry");
      }
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    }
  }

  return (
    <Drawer open={!!entry} onClose={onClose} title="Edit History Entry">
      <div className="flex flex-col gap-4">
        <div>
          {entry.accountName && <p className="text-sm font-medium">{entry.accountName}</p>}
          <p className="text-xs text-muted">{formattedDate}</p>
        </div>

        {isInvestment ? (
          <Field label="Holdings">
            <HoldingsEditor holdings={holdings} onChange={setHoldings} />
          </Field>
        ) : (
          <Field label={entry.accountType === "liability" ? "Amount Owed" : "Balance"} htmlFor={valueId}>
            <Input
              id={valueId}
              type="text"
              inputMode="decimal"
              value={valueStr}
              onChange={(e) => setValueStr(e.target.value)}
              onBlur={(e) => setValueStr(formatNumeric(parseNumeric(e.target.value)))}
              placeholder="0.00"
            />
          </Field>
        )}

        <FormError message={error} />

        <div className="flex items-center justify-between gap-2">
          <Button onClick={handleSave} disabled={saving}>
            {saving ? "Saving…" : "Save Changes"}
          </Button>
          <Popconfirm title="Delete this history entry? This cannot be undone." onConfirm={handleDelete}>
            <Button variant="dangerOutline">Delete Entry</Button>
          </Popconfirm>
        </div>
      </div>
    </Drawer>
  );
}
