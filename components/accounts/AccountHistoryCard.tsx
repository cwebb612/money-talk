"use client";

import { useId, useState } from "react";
import Card, { CardHeader, CardTitle } from "../ui/Card";
import Field from "../ui/Field";
import MonthRangePicker from "../ui/MonthRangePicker";
import Select from "../ui/Select";
import TextButton from "../ui/TextButton";
import { ListCardEmpty, ListCardRows } from "../ui/ListCard";
import HistoryListItem from "../history/HistoryListItem";
import HistoryEditDrawer, { EditableHistoryEntry } from "../history/HistoryEditDrawer";
import { DEFAULT_HISTORY_FILTERS } from "../history/HistoryFiltersBar";
import { useHistoryList } from "../history/useHistoryList";
import { SORT_OPTIONS, SortOrder } from "../../lib/utils/filters";

const PAGE_SIZE = 10;

interface AccountHistoryCardProps {
  accountId: string;
  onChanged: () => void;
}

export default function AccountHistoryCard({ accountId, onChanged }: AccountHistoryCardProps) {
  const rangeId = useId();
  const sortId = useId();
  const [filters, setFilters] = useState({ ...DEFAULT_HISTORY_FILTERS, accountId });
  const [editing, setEditing] = useState<EditableHistoryEntry | null>(null);
  const { items, hasMore, loading, loadMore, reload } = useHistoryList(filters, PAGE_SIZE);

  function handleChanged() {
    setEditing(null);
    reload();
    onChanged();
  }

  return (
    <Card padded={false}>
      <CardHeader>
        <CardTitle>History</CardTitle>
        {filters.months && (
          <TextButton onClick={() => setFilters({ ...filters, months: null })}>Clear filter</TextButton>
        )}
      </CardHeader>

      <div className="grid grid-cols-2 gap-3 border-b border-border px-5 tablet:px-6 py-4">
        <Field label="Date" htmlFor={rangeId}>
          <MonthRangePicker id={rangeId} value={filters.months} onChange={(months) => setFilters({ ...filters, months })} />
        </Field>
        <Field label="Sort" htmlFor={sortId}>
          <Select
            id={sortId}
            value={filters.sort}
            onChange={(sort) => setFilters({ ...filters, sort: sort as SortOrder })}
            options={SORT_OPTIONS}
          />
        </Field>
      </div>

      {loading && items.length === 0 ? (
        <ListCardEmpty>Loading…</ListCardEmpty>
      ) : items.length === 0 ? (
        <ListCardEmpty>No history in this range.</ListCardEmpty>
      ) : (
        <ListCardRows>
          {items.map((entry) => (
            <HistoryListItem key={entry._id} date={entry.date} value={entry.value} onEdit={() => setEditing(entry)} />
          ))}
        </ListCardRows>
      )}

      {hasMore && (
        <div className="border-t border-border px-5 tablet:px-6 py-3">
          <TextButton onClick={loadMore}>Load more</TextButton>
        </div>
      )}

      <HistoryEditDrawer entry={editing} onClose={() => setEditing(null)} onChanged={handleChanged} />
    </Card>
  );
}
