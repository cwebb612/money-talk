"use client";

import { useId } from "react";
import Select from "../ui/Select";
import Card from "../ui/Card";
import Field from "../ui/Field";
import MonthRangePicker from "../ui/MonthRangePicker";
import { AccountOption } from "../accounts/useAccountOptions";
import { SORT_OPTIONS, SortOrder } from "../../lib/utils/filters";
import { MonthRange } from "../../lib/utils/calendar";

export interface HistoryFilters {
  accountId: string;
  months: MonthRange | null;
  sort: SortOrder;
}

export const DEFAULT_HISTORY_FILTERS: HistoryFilters = {
  accountId: "",
  months: null,
  sort: "newest",
};

interface HistoryFiltersBarProps {
  filters: HistoryFilters;
  accounts: AccountOption[];
  onChange: (filters: HistoryFilters) => void;
}

export default function HistoryFiltersBar({ filters, accounts, onChange }: HistoryFiltersBarProps) {
  const accountId = useId();
  const rangeId = useId();
  const sortId = useId();

  function update(patch: Partial<HistoryFilters>) {
    onChange({ ...filters, ...patch });
  }

  return (
    <Card className="grid grid-cols-1 tablet:grid-cols-3 items-end gap-4">
      <Field label="Account" htmlFor={accountId}>
        <Select
          id={accountId}
          value={filters.accountId}
          onChange={(value) => update({ accountId: value })}
          options={[
            { value: "", label: "All accounts" },
            ...accounts.map((account) => ({ value: account._id, label: account.name })),
          ]}
        />
      </Field>

      <Field label="Date" htmlFor={rangeId}>
        <MonthRangePicker id={rangeId} value={filters.months} onChange={(months) => update({ months })} />
      </Field>

      <Field label="Sort" htmlFor={sortId}>
        <Select
          id={sortId}
          value={filters.sort}
          onChange={(value) => update({ sort: value as SortOrder })}
          options={SORT_OPTIONS}
        />
      </Field>
    </Card>
  );
}
