"use client";

import { useId } from "react";
import { Search, X } from "lucide-react";
import Select from "../ui/Select";
import SegmentedControl from "../ui/SegmentedControl";
import Card from "../ui/Card";
import Field from "../ui/Field";
import IconButton from "../ui/IconButton";
import Input from "../ui/Input";
import { AccountOption } from "../accounts/useAccountOptions";
import { NO_ACCOUNT, NoteFilters } from "../../lib/utils/notes";
import { DATE_RANGE_OPTIONS, DateRange, SORT_OPTIONS, SortOrder } from "../../lib/utils/filters";

const UNDATED_OPTIONS = [
  { value: "show", label: "Show" },
  { value: "hide", label: "Hide" },
];

interface NoteFiltersBarProps {
  filters: NoteFilters;
  accounts: AccountOption[];
  onChange: (filters: NoteFilters) => void;
}

export default function NoteFiltersBar({ filters, accounts, onChange }: NoteFiltersBarProps) {
  const searchId = useId();
  const accountId = useId();
  const rangeId = useId();
  const sortId = useId();

  function update(patch: Partial<NoteFilters>) {
    onChange({ ...filters, ...patch });
  }

  return (
    <Card className="grid grid-cols-1 tablet:grid-cols-3 desktop:grid-cols-[minmax(12rem,1fr)_11rem_10rem_9rem_auto] items-end gap-4">
      <Field label="Search" htmlFor={searchId} className="tablet:col-span-3 desktop:col-span-1">
        <div className="relative">
          <Search
            size={16}
            className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none text-muted"
          />
          <Input
            id={searchId}
            type="search"
            value={filters.query}
            onChange={(e) => update({ query: e.target.value })}
            placeholder="Search notes…"
            className="pl-9 pr-9 [&::-webkit-search-cancel-button]:hidden"
          />
          {filters.query && (
            <IconButton
              label="Clear search"
              onClick={() => update({ query: "" })}
              className="absolute right-0.5 top-0.5"
            >
              <X size={16} />
            </IconButton>
          )}
        </div>
      </Field>

      <Field label="Account" htmlFor={accountId}>
        <Select
          id={accountId}
          value={filters.accountId}
          onChange={(value) => update({ accountId: value })}
          options={[
            { value: "", label: "All accounts" },
            { value: NO_ACCOUNT, label: "No account" },
            ...accounts.map((account) => ({ value: account._id, label: account.name })),
          ]}
        />
      </Field>

      <Field label="Date" htmlFor={rangeId}>
        <Select
          id={rangeId}
          value={filters.range}
          onChange={(value) => update({ range: value as DateRange })}
          options={DATE_RANGE_OPTIONS}
        />
      </Field>

      <Field label="Sort" htmlFor={sortId}>
        <Select
          id={sortId}
          value={filters.sort}
          onChange={(value) => update({ sort: value as SortOrder })}
          options={SORT_OPTIONS}
        />
      </Field>

      <Field label="Undated" className="tablet:col-span-3 desktop:col-span-1">
        <div className="flex items-center h-9">
          <SegmentedControl
            ariaLabel="Undated notes"
            value={filters.includeUndated ? "show" : "hide"}
            options={UNDATED_OPTIONS}
            onChange={(value) => update({ includeUndated: value === "show" })}
          />
        </div>
      </Field>
    </Card>
  );
}
