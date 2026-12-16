"use client";

import { ReactNode, useId, useState } from "react";
import { formatNumeric, parseNumeric } from "../../lib/utils/money";
import { LABEL_CLASS } from "./Field";
import { clamp } from "../../lib/utils/math";

interface Props {
  label: string;
  value: number;
  onChange: (value: number) => void;
  prefix?: string;
  suffix?: string;
  min?: number;
  max?: number;
  integer?: boolean;
  inline?: boolean;
  hideLabel?: boolean;
  slider?: { min: number; max: number; step: number };
  info?: ReactNode;
}

export default function NumberField(props: Props) {
  const { label, value, onChange, prefix, suffix, integer, inline, hideLabel, slider, info } = props;
  const min = props.min ?? slider?.min;
  const max = props.max ?? slider?.max;
  const id = useId();
  const [draft, setDraft] = useState<string | null>(null);

  function commit(text: string) {
    const parsed = parseNumeric(text);
    onChange(clamp(integer ? Math.round(parsed) : parsed, min, max));
  }

  const box = (
    <div className={`field-control flex items-center gap-1 px-3 h-9 ${inline ? "max-w-36" : ""}`}>
      {prefix && <span className="text-muted">{prefix}</span>}
      <input
        id={id}
        type="text"
        inputMode="decimal"
        value={draft ?? (value === 0 ? "0" : formatNumeric(value))}
        onFocus={(e) => {
          setDraft(e.target.value);
          e.target.select();
        }}
        onChange={(e) => {
          setDraft(e.target.value);
          commit(e.target.value);
        }}
        onBlur={(e) => {
          commit(e.target.value);
          setDraft(null);
        }}
        className={`flex-1 min-w-0 bg-transparent outline-none ${inline ? "text-right" : ""}`}
      />
      {suffix && <span className="text-muted">{suffix}</span>}
    </div>
  );

  return (
    <div className="flex flex-col gap-2 min-w-0">
      <div className={inline ? "flex items-center justify-between gap-3" : "flex flex-col gap-1.5"}>
        <span className={hideLabel ? "contents" : "flex items-center gap-1"}>
          <label htmlFor={id} className={hideLabel ? "sr-only" : LABEL_CLASS}>
            {label}
          </label>
          {info}
        </span>
        {box}
      </div>
      {slider && (
        <input
          type="range"
          aria-label={label}
          min={slider.min}
          max={slider.max}
          step={slider.step}
          value={clamp(value, slider.min, slider.max)}
          onChange={(e) => onChange(Number(e.target.value))}
          className="w-full h-5"
        />
      )}
    </div>
  );
}
