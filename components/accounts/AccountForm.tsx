"use client";

import { useId, useState } from "react";
import Button from "../ui/Button";
import Field from "../ui/Field";
import FormError from "../ui/FormError";
import Input from "../ui/Input";
import SegmentedControl from "../ui/SegmentedControl";
import Textarea from "../ui/Textarea";
import { ACCOUNT_TYPE_OPTIONS } from "./accountTypes";
import HoldingsEditor, { Holding } from "./HoldingsEditor";
import { AccountType } from "../../lib/db/models/account";
import { parseNumeric, formatNumeric } from "../../lib/utils/money";
import { NOTE_MAX_LENGTH } from "../../lib/utils/notes";

export interface AccountFormData {
  name: string;
  type: AccountType;
  institutionUrl: string;
  notes: string;
  balance: number;
  holdings: Holding[];
  recordedAt?: string;
  chartNote?: string;
}

interface AccountFormProps {
  initial?: Partial<AccountFormData>;
  onSubmit: (data: AccountFormData) => Promise<void>;
  onDelete?: () => Promise<void>;
  submitLabel?: string;
  showDateField?: boolean;
}

export default function AccountForm({
  initial,
  onSubmit,
  onDelete,
  submitLabel = "Save",
  showDateField = false,
}: AccountFormProps) {
  const today = new Date().toLocaleDateString("en-CA"); // YYYY-MM-DD in browser's local timezone
  const id = useId();
  const [name, setName] = useState(initial?.name ?? "");
  const [type, setType] = useState<AccountType>(initial?.type ?? "cash");
  const [institutionUrl, setInstitutionUrl] = useState(initial?.institutionUrl ?? "");
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [balanceStr, setBalanceStr] = useState(formatNumeric(initial?.balance ?? 0));
  const [holdings, setHoldings] = useState<Holding[]>(initial?.holdings ?? []);
  const [recordedAt, setRecordedAt] = useState(initial?.recordedAt ?? today);
  const [chartNote, setChartNote] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await onSubmit({
        name,
        type,
        institutionUrl,
        notes,
        balance: parseNumeric(balanceStr),
        holdings,
        ...(showDateField ? { recordedAt, chartNote: chartNote.trim() } : {}),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  const isCashLike = type === "cash" || type === "liability";

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5">
      <Field label="Account Name" htmlFor={`${id}-name`}>
        <Input
          id={`${id}-name`}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Chase Checking"
          required
        />
      </Field>

      <Field label="Type">
        <SegmentedControl ariaLabel="Type" value={type} options={ACCOUNT_TYPE_OPTIONS} onChange={setType} />
      </Field>

      <Field label="Institution Link (optional)" htmlFor={`${id}-url`}>
        <Input
          id={`${id}-url`}
          type="url"
          value={institutionUrl}
          onChange={(e) => setInstitutionUrl(e.target.value)}
          placeholder="https://your-bank.com"
        />
      </Field>

      <Field label="Account Notes (optional)" htmlFor={`${id}-notes`}>
        <Textarea
          id={`${id}-notes`}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          maxLength={1000}
          placeholder="e.g. Emergency fund target: $15k"
          rows={3}
        />
        {notes.length > 0 && <p className="mt-1 text-right text-xs text-muted">{notes.length}/1000</p>}
      </Field>

      {isCashLike ? (
        <Field label={type === "liability" ? "Amount Owed" : "Balance"} htmlFor={`${id}-balance`}>
          <Input
            id={`${id}-balance`}
            type="text"
            inputMode="decimal"
            value={balanceStr}
            onChange={(e) => setBalanceStr(e.target.value)}
            onBlur={(e) => setBalanceStr(formatNumeric(parseNumeric(e.target.value)))}
            placeholder="0.00"
            required
          />
        </Field>
      ) : (
        <Field label="Holdings">
          <HoldingsEditor holdings={holdings} onChange={setHoldings} />
        </Field>
      )}

      {showDateField && (
        <>
          <Field label="Date" htmlFor={`${id}-date`}>
            <Input
              id={`${id}-date`}
              type="date"
              value={recordedAt}
              onChange={(e) => setRecordedAt(e.target.value)}
              required
            />
          </Field>

          <Field label="Chart Note (optional)" htmlFor={`${id}-chart-note`}>
            <Textarea
              id={`${id}-chart-note`}
              value={chartNote}
              onChange={(e) => setChartNote(e.target.value)}
              maxLength={NOTE_MAX_LENGTH}
              placeholder="e.g. Paid off the car loan"
              rows={2}
            />
            <p className="mt-1.5 text-xs text-muted">Shows on the net worth chart on this date.</p>
          </Field>
        </>
      )}

      <FormError message={error} />

      <div className="flex items-center justify-between gap-2">
        <Button type="submit" disabled={loading}>
          {loading ? "Saving…" : submitLabel}
        </Button>
        {onDelete && (
          <Button variant="dangerOutline" onClick={onDelete}>
            Delete Account
          </Button>
        )}
      </div>
    </form>
  );
}
