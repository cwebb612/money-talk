"use client";

import { useState } from "react";
import HistoryFiltersBar, {
  HistoryFilters,
  DEFAULT_HISTORY_FILTERS,
} from "../../../components/history/HistoryFiltersBar";
import { PageContainer } from "../../../components/ui/DashboardGrid";
import PageHeader from "../../../components/ui/PageHeader";
import TextButton from "../../../components/ui/TextButton";
import ListCard, { ListCardEmpty, ListCardRows } from "../../../components/ui/ListCard";
import { useAccountOptions } from "../../../components/accounts/useAccountOptions";
import HistoryListItem from "../../../components/history/HistoryListItem";
import HistoryEditDrawer, { EditableHistoryEntry } from "../../../components/history/HistoryEditDrawer";
import { useHistoryList } from "../../../components/history/useHistoryList";

const PAGE_SIZE = 50;

function hasActiveFilters(filters: HistoryFilters): boolean {
  return filters.accountId !== DEFAULT_HISTORY_FILTERS.accountId || filters.months !== DEFAULT_HISTORY_FILTERS.months;
}

export default function HistoryPage() {
  const [editing, setEditing] = useState<EditableHistoryEntry | null>(null);
  const [filters, setFilters] = useState(DEFAULT_HISTORY_FILTERS);
  const accounts = useAccountOptions();
  const { items, hasMore, loading, loadMore, reload } = useHistoryList(filters, PAGE_SIZE);

  const filtersActive = hasActiveFilters(filters);

  function listSummary(): string {
    if (loading) return "Loading…";
    return `${items.length}${hasMore ? "+" : ""} ${items.length === 1 ? "entry" : "entries"}`;
  }

  function clearFilters() {
    setFilters({ ...DEFAULT_HISTORY_FILTERS, sort: filters.sort });
  }

  function handleChanged() {
    setEditing(null);
    reload();
  }

  return (
    <PageContainer width="content">
      <PageHeader title="History" showBack />

      <div className="flex flex-col gap-6">
        <HistoryFiltersBar filters={filters} accounts={accounts} onChange={setFilters} />

        <ListCard summary={listSummary()} onClearFilters={filtersActive ? clearFilters : undefined}>
          {!loading && items.length === 0 ? (
            <ListCardEmpty>{filtersActive ? "No history matches these filters." : "No history yet."}</ListCardEmpty>
          ) : (
            <ListCardRows>
              {items.map((entry) => (
                <HistoryListItem
                  key={entry._id}
                  date={entry.date}
                  value={entry.value}
                  accountName={entry.accountName}
                  accountType={entry.accountType}
                  onEdit={() => setEditing(entry)}
                />
              ))}
            </ListCardRows>
          )}

          {hasMore && (
            <div className="border-t border-border px-5 tablet:px-6 py-3">
              <TextButton onClick={loadMore}>Load more</TextButton>
            </div>
          )}
        </ListCard>
      </div>

      <HistoryEditDrawer
        entry={editing}
        onClose={() => setEditing(null)}
        onChanged={handleChanged}
      />
    </PageContainer>
  );
}
