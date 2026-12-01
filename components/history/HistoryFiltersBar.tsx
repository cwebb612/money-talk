"use client";

import { useId } from "react";
import Select from "../ui/Select";
import Card from "../ui/Card";
import Field from "../ui/Field";
import { AccountOption } from "../accounts/useAccountOptions";
import { DATE_RANGE_OPTIONS, DateRange, SORT_OPTIONS, SortOrder } from "../../lib/utils/filters";

export interface HistoryFilters {
  accountId: string;
  range: DateRange;
  sort: SortOrder;
}

export const DEFAULT_HISTORY_FILTERS: HistoryFilters = {
  accountId: "",
  range: "all",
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
    </Card>
  );
}
