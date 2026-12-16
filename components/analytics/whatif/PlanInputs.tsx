"use client";

import { ReactNode, useId } from "react";
import { X } from "lucide-react";
import DatePicker from "../../ui/DatePicker";
import IconButton from "../../ui/IconButton";
import InfoTip from "../../ui/InfoTip";
import NumberField from "../../ui/NumberField";
import SegmentedControl from "../../ui/SegmentedControl";
import TextButton from "../../ui/TextButton";
import { LABEL_CLASS } from "../../ui/Field";
import { Buy, FREQUENCIES, InvestmentPlan } from "../../../lib/utils/investmentSim";
import { FREQUENCY_LABELS, START_PRESETS, yearsBefore } from "./plan";

interface Props {
  plan: InvestmentPlan;
  today: string;
  onChange: (patch: Partial<InvestmentPlan>) => void;
}

const FREQUENCY_OPTIONS = FREQUENCIES.map((value) => ({ value, label: FREQUENCY_LABELS[value] }));
const PRESET_OPTIONS = START_PRESETS.map((years) => ({ value: String(years), label: `${years}Y ago` }));
const DIVIDEND_OPTIONS = [
  { value: "reinvest", label: "Reinvest" },
  { value: "cash", label: "Keep as cash" },
] as const;

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="flex flex-col gap-3 border-t border-border pt-4">
      <legend className="float-left mb-1 text-sm font-semibold">{title}</legend>
      {children}
    </fieldset>
  );
}

function ExtraBuyRow({ buy, index, today, onChange, onRemove }: {
  buy: Buy;
  index: number;
  today: string;
  onChange: (buy: Buy) => void;
  onRemove: () => void;
}) {
  return (
    <div className="flex items-center gap-2">
      <div className="w-36 shrink-0">
        <DatePicker value={buy.date} max={today} onChange={(date) => onChange({ ...buy, date })} />
      </div>
      <div className="min-w-0 flex-1">
        <NumberField hideLabel label={`Buy ${index + 1} amount`} prefix="$" value={buy.amount} onChange={(amount) => onChange({ ...buy, amount })} />
      </div>
      <IconButton label={`Remove buy ${index + 1}`} onClick={onRemove}>
        <X size={16} />
      </IconButton>
    </div>
  );
}

export default function PlanInputs({ plan, today, onChange }: Props) {
  const startId = useId();
  const stopId = useId();
  const preset = START_PRESETS.find((years) => yearsBefore(today, years) === plan.startDate);
  const hasRecurring = plan.recurringAmount > 0;

  function updateBuy(index: number, buy: Buy) {
    onChange({ extraBuys: plan.extraBuys.map((b, i) => (i === index ? buy : b)) });
  }

  return (
    <div className="flex flex-col gap-4">
      <Section title="When">
        <div className="flex flex-col gap-1.5">
          <label htmlFor={startId} className={LABEL_CLASS}>
            Start date
          </label>
          <DatePicker id={startId} value={plan.startDate} max={today} onChange={(startDate) => onChange({ startDate })} />
        </div>
        <SegmentedControl
          ariaLabel="Start date shortcuts"
          value={preset ? String(preset) : ""}
          options={PRESET_OPTIONS}
          onChange={(years) => onChange({ startDate: yearsBefore(today, Number(years)) })}
        />
      </Section>

      <Section title="How much">
        <NumberField
          inline
          integer
          label="On the start date"
          prefix="$"
          value={plan.initialAmount}
          onChange={(initialAmount) => onChange({ initialAmount })}
        />
        <NumberField
          inline
          integer
          label={plan.initialAmount > 0 ? "Then add" : "Add"}
          prefix="$"
          value={plan.recurringAmount}
          onChange={(recurringAmount) => onChange({ recurringAmount })}
        />
        <SegmentedControl
          ariaLabel="How often"
          value={plan.frequency}
          options={FREQUENCY_OPTIONS}
          onChange={(frequency) => onChange({ frequency })}
        />
        {hasRecurring && (
          <div className="flex flex-col gap-1.5">
            <label htmlFor={stopId} className={LABEL_CLASS}>
              Stop adding on
            </label>
            <DatePicker
              id={stopId}
              value={plan.endDate ?? ""}
              min={plan.startDate}
              max={today}
              clearable
              placeholder="Never (keep adding)"
              onChange={(date) => onChange({ endDate: date || null })}
            />
          </div>
        )}
      </Section>

      <Section title="Other buys">
        {plan.extraBuys.length === 0 && <p className="text-xs text-muted">Add a bonus, a tax refund or any other one-time buy.</p>}
        {plan.extraBuys.map((buy, index) => (
          <ExtraBuyRow
            key={index}
            buy={buy}
            index={index}
            today={today}
            onChange={(next) => updateBuy(index, next)}
            onRemove={() => onChange({ extraBuys: plan.extraBuys.filter((_, i) => i !== index) })}
          />
        ))}
        <TextButton
          className="self-start text-sm"
          onClick={() => onChange({ extraBuys: [...plan.extraBuys, { date: plan.extraBuys.at(-1)?.date ?? today, amount: 1000 }] })}
        >
          + Add a one-time buy
        </TextButton>
      </Section>

      <Section title="Dividends">
        <div className="flex items-center gap-2">
          <SegmentedControl
            ariaLabel="Dividends"
            value={plan.reinvestDividends ? "reinvest" : "cash"}
            options={DIVIDEND_OPTIONS}
            onChange={(value) => onChange({ reinvestDividends: value === "reinvest" })}
          />
          <InfoTip label="About dividends">
            <span className="block">
              <strong>Reinvest</strong> buys more shares with each dividend. Most brokers do this by default.
            </span>
            <span className="block mt-1">
              <strong>Keep as cash</strong> holds the dividends as cash. The value still counts them.
            </span>
          </InfoTip>
        </div>
      </Section>
    </div>
  );
}
