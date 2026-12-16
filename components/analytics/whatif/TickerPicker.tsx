"use client";

import { FormEvent, useId, useState } from "react";
import { CircleAlert, LoaderCircle, X } from "lucide-react";
import Button from "../../ui/Button";
import Input from "../../ui/Input";
import { LABEL_CLASS } from "../../ui/Field";
import { normalizeTicker } from "../../../lib/utils/ticker";
import { PriceLoad } from "../market/usePriceHistories";
import { MAX_TICKERS } from "./plan";

interface Props {
  tickers: string[];
  colors: string[];
  loads: Record<string, PriceLoad>;
  suggestions: string[];
  onChange: (tickers: string[]) => void;
}

function TickerChip({ ticker, color, load, onRemove }: { ticker: string; color: string; load: PriceLoad; onRemove: () => void }) {
  const failed = load.status === "error";
  const title = load.status === "ready" ? load.history.name : failed ? load.message : "Loading prices";

  return (
    <span
      title={title}
      className={`inline-flex h-8 items-center gap-1.5 rounded-md border pl-2.5 pr-1 text-sm font-semibold ${
        failed ? "border-negative/50 text-negative" : "border-border bg-bg"
      }`}
    >
      {load.status === "loading" && <LoaderCircle size={12} className="animate-spin text-muted" aria-hidden />}
      {failed && <CircleAlert size={12} aria-hidden />}
      {load.status === "ready" && <span className="size-2.5 rounded-full" style={{ backgroundColor: color }} aria-hidden />}
      {ticker}
      <button
        type="button"
        aria-label={`Remove ${ticker}`}
        onClick={onRemove}
        className="flex size-6 items-center justify-center rounded text-muted transition-colors hover:bg-subtle hover:text-text"
      >
        <X size={14} />
      </button>
    </span>
  );
}

export default function TickerPicker({ tickers, colors, loads, suggestions, onChange }: Props) {
  const inputId = useId();
  const [draft, setDraft] = useState("");
  const [inputError, setInputError] = useState<string | null>(null);
  const full = tickers.length >= MAX_TICKERS;
  const quickPicks = suggestions.filter((ticker) => !tickers.includes(ticker));

  function add(raw: string) {
    const ticker = normalizeTicker(raw);
    if (!ticker) {
      setInputError("Enter a ticker symbol, such as VTI or AAPL.");
      return;
    }
    setInputError(null);
    setDraft("");
    if (!tickers.includes(ticker) && !full) onChange([...tickers, ticker]);
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    add(draft);
  }

  const errors = tickers.flatMap((ticker) => {
    const load = loads[ticker];
    return load?.status === "error" ? [{ ticker, message: load.message }] : [];
  });
  const firstLoad = loads[tickers[0]];
  const singleName = tickers.length === 1 && firstLoad?.status === "ready" ? firstLoad.history.name : null;

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={inputId} className={LABEL_CLASS}>
        {tickers.length > 1 ? "Compare" : "Invest in"}
      </label>

      <div className="flex flex-wrap items-center gap-2">
        {tickers.map((ticker, index) => (
          <TickerChip
            key={ticker}
            ticker={ticker}
            color={colors[index]}
            load={loads[ticker]}
            onRemove={() => onChange(tickers.filter((t) => t !== ticker))}
          />
        ))}
      </div>

      {singleName && <p className="text-xs text-muted">{singleName}</p>}

      {errors.map(({ ticker, message }) => (
        <p key={ticker} role="alert" className="text-xs text-negative">
          {message}
        </p>
      ))}

      {full ? (
        <p className="text-xs text-muted">You can compare up to {MAX_TICKERS}. Remove one to add another.</p>
      ) : (
        <>
          <form onSubmit={submit} className="flex gap-2">
            <Input
              id={inputId}
              value={draft}
              onChange={(e) => {
                setDraft(e.target.value.toUpperCase());
                setInputError(null);
              }}
              placeholder={tickers.length === 0 ? "Ticker, e.g. VTI" : "Add a ticker to compare"}
              autoComplete="off"
              spellCheck={false}
              aria-invalid={inputError !== null}
              className="min-w-0 flex-1 uppercase placeholder:normal-case"
            />
            <Button type="submit" variant="secondary" disabled={draft.trim() === ""}>
              Add
            </Button>
          </form>
          {inputError && <p className="text-xs text-negative">{inputError}</p>}
          {quickPicks.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs text-muted">Quick add:</span>
              {quickPicks.map((ticker) => (
                <button
                  key={ticker}
                  type="button"
                  onClick={() => add(ticker)}
                  className="rounded border border-border px-1.5 py-0.5 text-xs font-medium text-muted transition-colors hover:border-control hover:text-text"
                >
                  {ticker}
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
