"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { EditableHistoryEntry } from "./HistoryEditDrawer";
import { HistoryFilters } from "./HistoryFiltersBar";
import { monthRangeDates } from "../../lib/utils/calendar";

function historyQuery(filters: HistoryFilters, limit: number): string {
  const params = new URLSearchParams({ limit: String(limit), skip: "0", sort: filters.sort });
  if (filters.accountId) params.set("accountId", filters.accountId);
  if (filters.months) {
    const { from, to } = monthRangeDates(filters.months);
    params.set("from", from);
    params.set("to", to);
  }
  return params.toString();
}

export function useHistoryList(filters: HistoryFilters, pageSize: number) {
  const [items, setItems] = useState<EditableHistoryEntry[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const latestRequest = useRef(0);

  const fetchPage = useCallback(
    (limit: number) => {
      const request = ++latestRequest.current;
      const isLatest = () => request === latestRequest.current;
      fetch(`/api/history?${historyQuery(filters, limit)}`)
        .then((r) => r.json())
        .then((data: { items: EditableHistoryEntry[]; hasMore: boolean }) => {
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
    fetchPage(pageSize);
  }, [fetchPage, pageSize]);

  return {
    items,
    hasMore,
    loading,
    loadMore: () => fetchPage(items.length + pageSize),
    reload: () => fetchPage(Math.max(items.length, pageSize)),
  };
}
