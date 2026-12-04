"use client";

import { useState } from "react";
import Input from "../ui/Input";
import Button from "../ui/Button";
import IconButton from "../ui/IconButton";
import { formatUSD, parseNumeric, formatNumeric } from "../../lib/utils/money";
import { X } from "lucide-react";

export interface Holding {
  ticker: string;
  quantity: number;
  pricePerUnit: number;
}

type FetchStatus = "idle" | "loading" | "error";

interface HoldingsEditorProps {
  holdings: Holding[];
  onChange: (holdings: Holding[]) => void;
}

export default function HoldingsEditor({ holdings, onChange }: HoldingsEditorProps) {
  const [fetchStatus, setFetchStatus] = useState<FetchStatus[]>(
    () => holdings.map(() => "idle")
  );
  const [displayQtys, setDisplayQtys] = useState<string[]>(
    () => holdings.map((h) => formatNumeric(h.quantity))
  );

  function addRow() {
    onChange([...holdings, { ticker: "", quantity: 0, pricePerUnit: 0 }]);
    setFetchStatus((prev) => [...prev, "idle"]);
    setDisplayQtys((prev) => [...prev, ""]);
  }

  function removeRow(index: number) {
    onChange(holdings.filter((_, i) => i !== index));
    setFetchStatus((prev) => prev.filter((_, i) => i !== index));
    setDisplayQtys((prev) => prev.filter((_, i) => i !== index));
  }

  function updateRow(index: number, field: keyof Holding, value: string | number) {
    const updated = holdings.map((h, i) => (i === index ? { ...h, [field]: value } : h));
    onChange(updated);
  }

  async function fetchPrice(index: number, ticker: string) {
    if (!ticker) return;
    if (ticker === "CASH") {
      updateRow(index, "pricePerUnit", 1);
      setFetchStatus((prev) => prev.map((s, i) => (i === index ? "idle" : s)));
      return;
    }
    setFetchStatus((prev) => prev.map((s, i) => (i === index ? "loading" : s)));
    try {
      const res = await fetch(`/api/quote/${encodeURIComponent(ticker)}`);
      if (!res.ok) throw new Error();
      const { price } = await res.json();
      updateRow(index, "pricePerUnit", price);
      setFetchStatus((prev) => prev.map((s, i) => (i === index ? "idle" : s)));
    } catch {
      setFetchStatus((prev) => prev.map((s, i) => (i === index ? "error" : s)));
    }
  }

  return (
    <div className="@container flex flex-col gap-3">
      {holdings.map((holding, i) => (
        <div key={i} className="grid grid-cols-[1fr_1fr_auto] items-center gap-2 @md:grid-cols-[1fr_1fr_6rem_6rem_auto]">
          <Input
            placeholder="Ticker or CASH"
            value={holding.ticker}
            onChange={(e) => updateRow(i, "ticker", e.target.value.trim().toUpperCase())}
            onBlur={(e) => fetchPrice(i, e.target.value.trim().toUpperCase())}
          />
          <Input
            type="text"
            inputMode="decimal"
            placeholder="Qty"
            value={displayQtys[i] ?? ""}
            onChange={(e) => {
              setDisplayQtys((prev) => prev.map((s, j) => j === i ? e.target.value : s));
              updateRow(i, "quantity", parseNumeric(e.target.value));
            }}
            onBlur={() => setDisplayQtys((prev) => prev.map((s, j) => j === i ? formatNumeric(parseNumeric(s)) : s))}
          />
          <span className="order-1 text-xs tabular-nums text-muted @md:order-none">
            {fetchStatus[i] === "loading" && "Fetching..."}
            {fetchStatus[i] === "error" && "Not found"}
            {fetchStatus[i] === "idle" && holding.pricePerUnit > 0 && formatUSD(holding.pricePerUnit)}
            {fetchStatus[i] === "idle" && holding.pricePerUnit === 0 && "—"}
          </span>
          <span className="order-1 text-right text-xs tabular-nums @md:order-none">
            {holding.pricePerUnit > 0 ? formatUSD(holding.quantity * holding.pricePerUnit) : "—"}
          </span>
          <IconButton label="Remove holding" onClick={() => removeRow(i)}>
            <X size={16} />
          </IconButton>
        </div>
      ))}
      <Button variant="secondary" size="sm" onClick={addRow} className="self-start">
        + Add holding
      </Button>
    </div>
  );
}
