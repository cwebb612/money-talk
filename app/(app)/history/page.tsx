"use client";

import { useCallback, useEffect, useRef, useState } from "react";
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
import HistoryEditDrawer, { EditableHistory } from "../../../components/history/HistoryEditDrawer";
import { AccountType } from "../../../lib/db/models/account";
import { Holding } from "../../../components/accounts/HoldingsEditor";
import { rangeStartDate, todayString } from "../../../lib/utils/filters";

interface HistoryEntry {
  _id: string;
  accountId: string;
  accountName: string;
  accountType: AccountType;
  value: number;
  holdings: Holding[];
  date: string;
  recordedAt: string;
}

const PAGE_SIZE = 50;

function historyQuery(filters: HistoryFilters, limit: number): string {
  const params = new URLSearchParams({ limit: String(limit), skip: "0", sort: filters.sort });
  if (filters.accountId) params.set("accountId", filters.accountId);
  const from = rangeStartDate(filters.range, todayString());
  if (from) params.set("from", from);
  return params.toString();
}

function hasActiveFilters(filters: HistoryFilters): boolean {
  return filters.accountId !== DEFAULT_HISTORY_FILTERS.accountId || filters.range !== DEFAULT_HISTORY_FILTERS.range;
}

export default function HistoryPage() {
  const [items, setItems] = useState<HistoryEntry[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<EditableHistory | null>(null);
  const [filters, setFilters] = useState(DEFAULT_HISTORY_FILTERS);
  const accounts = useAccountOptions();
  const latestRequest = useRef(0);

  const fetchPage = useCallback(
    (limit: number) => {
      const request = ++latestRequest.current;
      const isLatest = () => request === latestRequest.current;
      fetch(`/api/history?${historyQuery(filters, limit)}`)
        .then((r) => r.json())
        .then((data: { items: HistoryEntry[]; hasMore: boolean }) => {
          if (!isLatest()) return;
          setItems(data.items);
          setHasMore(data.hasMore);
        })
        .finally(() => {
          if (isLatest()) setLoading(false);
        });
    },
    [filters]
  );

  useEffect(() => {
    fetchPage(PAGE_SIZE);
  }, [fetchPage]);

  const filtersActive = hasActiveFilters(filters);

  function listSummary(): string {
    if (loading) return "Loading…";
    return `${items.length}${hasMore ? "+" : ""} ${items.length === 1 ? "entry" : "entries"}`;
  }

  function clearFilters() {
    setFilters({ ...DEFAULT_HISTORY_FILTERS, sort: filters.sort });
  }

  function loadMore() {
    fetchPage(items.length + PAGE_SIZE);
  }

  function handleEdit(entry: HistoryEntry) {
    setEditing({
      _id: entry._id,
      accountId: entry.accountId,
      accountType: entry.accountType,
      accountName: entry.accountName,
      date: entry.date,
      value: entry.value,
      holdings: entry.holdings,
    });
  }

  function handleChanged() {
    setEditing(null);
    fetchPage(Math.max(items.length, PAGE_SIZE));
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
                  onEdit={() => handleEdit(entry)}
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
        onSaved={handleChanged}
        onDeleted={handleChanged}
      />
    </PageContainer>
  );
}
