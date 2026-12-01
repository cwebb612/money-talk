"use client";

import { useId, useState } from "react";
import { Trash2 } from "lucide-react";
import Button from "../ui/Button";
import Popconfirm from "../ui/Popconfirm";
import Select from "../ui/Select";
import SegmentedControl from "../ui/SegmentedControl";
import Textarea from "../ui/Textarea";
import Field from "../ui/Field";
import FormError from "../ui/FormError";
import { AccountOption } from "../accounts/useAccountOptions";
import { NOTE_MAX_LENGTH } from "../../lib/utils/notes";
import { todayString } from "../../lib/utils/filters";

const DATE_MODES = [
  { value: "dated", label: "On a date" },
  { value: "undated", label: "No date" },
];

const fieldHintClass = "mt-1.5 text-xs text-muted";

export interface NoteFormValues {
  body: string;
  date: string | null;
  accountId?: string | null;
}

interface NoteFormProps {
  initial?: Partial<NoteFormValues>;
  accounts?: AccountOption[];
  submitLabel?: string;
  placeholder?: string;
  autoFocus?: boolean;
  onSubmit: (values: NoteFormValues) => Promise<void>;
  onCancel?: () => void;
  onDelete?: () => Promise<void>;
}

export default function NoteForm({
  initial,
  accounts,
  submitLabel = "Save",
  placeholder = "Write a note…",
  autoFocus = false,
  onSubmit,
  onCancel,
  onDelete,
}: NoteFormProps) {
  const [body, setBody] = useState(initial?.body ?? "");
  const [date, setDate] = useState(initial?.date ?? todayString());
  const [undated, setUndated] = useState(!initial?.date);
  const [accountId, setAccountId] = useState(initial?.accountId ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const dateInputId = useId();
  const accountSelectId = useId();

  const canSave = body.trim().length > 0 && (undated || date !== "") && !saving;

  async function submit() {
    if (!canSave) return;
    setError("");
    setSaving(true);
    try {
      await onSubmit({
        body: body.trim(),
        date: undated ? null : date,
        ...(accounts ? { accountId: accountId || null } : {}),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setSaving(false);
    }
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      submit();
    }
    if (e.key === "Escape" && onCancel) onCancel();
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      className="flex flex-col gap-4"
    >
      <Textarea
        value={body}
        onChange={(e) => setBody(e.target.value)}
        onKeyDown={handleKeyDown}
        maxLength={NOTE_MAX_LENGTH}
        placeholder={placeholder}
        aria-label="Note"
        autoFocus={autoFocus}
        rows={3}
      />

      <div className={`grid grid-cols-1 gap-4 ${accounts ? "desktop:grid-cols-2" : ""}`}>
        <Field label="Date" htmlFor={dateInputId}>
          <div className="flex gap-2">
            <div className={`field-control relative h-9 min-w-0 flex-1 ${undated ? "border-dashed" : ""}`}>
              <input
                id={dateInputId}
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                disabled={undated}
                aria-hidden={undated}
                tabIndex={undated ? -1 : undefined}
                className={`flex size-full items-center px-3 outline-none transition-opacity duration-150 ${undated ? "opacity-0" : ""}`}
              />
              <div
                aria-hidden={!undated}
                className={`pointer-events-none absolute inset-0 flex items-center px-3 text-muted transition-opacity duration-150 ${
                  undated ? "" : "opacity-0"
                }`}
              >
                No date
              </div>
            </div>
            <div className="flex shrink-0">
              <SegmentedControl
                ariaLabel="Date"
                value={undated ? "undated" : "dated"}
                options={DATE_MODES}
                onChange={(mode) => setUndated(mode === "undated")}
              />
            </div>
          </div>
          <p className={fieldHintClass}>{undated ? "Not shown on the chart." : "Shows on the net worth chart."}</p>
        </Field>

        {accounts && (
          <Field label="Account" htmlFor={accountSelectId}>
            <Select
              id={accountSelectId}
              value={accountId}
              onChange={setAccountId}
              options={[
                { value: "", label: "No account" },
                ...accounts.map((account) => ({ value: account._id, label: account.name })),
              ]}
            />
            <p className={fieldHintClass}>
              {accountId ? "Also shows on the account page." : "Not linked to an account."}
            </p>
          </Field>
        )}
      </div>

      <FormError message={error} />

      <div className="flex items-center gap-2">
        <Button type="submit" disabled={!canSave}>
          {saving ? "Saving…" : submitLabel}
        </Button>
        {onCancel && (
          <Button type="button" variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
        )}
        {body.length > NOTE_MAX_LENGTH * 0.9 && (
          <span className="text-xs text-muted">
            {body.length}/{NOTE_MAX_LENGTH}
          </span>
        )}
        {onDelete && (
          <div className="ml-auto">
            <Popconfirm title="Delete this note?" onConfirm={onDelete}>
              <Button variant="dangerOutline">
                <Trash2 size={14} />
                Delete
              </Button>
            </Popconfirm>
          </div>
        )}
      </div>
    </form>
  );
}
