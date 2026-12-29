import { useRef } from "react";
import {
  NumberField,
  NumberFieldDecrement,
  NumberFieldIncrement,
  NumberFieldInput,
} from "@repo/ui/components/number-field";
import { snapNumber } from "./control-format.ts";

interface NumericProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  compact?: boolean;
  stepper?: boolean;
  onChange: (value: number) => void;
}

export const NumericInput = ({
  label,
  value,
  min,
  max,
  step = 1,
  compact = false,
  stepper = false,
  onChange,
}: NumericProps) => {
  const cancelled = useRef(false);

  return (
    <NumberField
      render={<span />}
      value={value}
      min={min}
      max={max}
      step={step}
      smallStep={step}
      format={{
        useGrouping: false,
        minimumFractionDigits: step < 1 ? 2 : 0,
        maximumFractionDigits: 10,
      }}
      onValueChange={(next, details) => {
        if (next !== null && !details.reason.startsWith("input-")) {
          onChange(next);
        }
      }}
      onValueCommitted={(next, details) => {
        if (next !== null && !cancelled.current && details.reason === "input-blur") {
          onChange(snapNumber(next, { default: value, min, max, step, type: "number" }));
        }
      }}
    >
      {stepper && <NumberFieldDecrement aria-label={`Decrease ${label}`} />}
      <NumberFieldInput
        aria-label={label}
        className={stepper ? "bg-foreground/10 text-center" : "text-right"}
        style={{
          width: `${compact ? Math.max(2, String(value).length, step < 1 ? 4 : 0) + 1.25 : Math.max(5, String(value).length + 2)}ch`,
        }}
        onFocus={(event) => {
          cancelled.current = false;
          event.currentTarget.select();
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape" || event.key === "Enter") {
            event.preventDefault();
            event.stopPropagation();
            cancelled.current = event.key === "Escape";
            event.currentTarget.blur();
          }
        }}
      />
      {stepper && <NumberFieldIncrement aria-label={`Increase ${label}`} />}
    </NumberField>
  );
};
