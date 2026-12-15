import { useRef } from "react";
import { MinusIcon, PlusIcon } from "lucide-react";
import { NumberField } from "@repo/ui/components/number-field";
import { snapNumber } from "./control-format.ts";

export const ICON_BUTTON =
  "grid size-[26px] shrink-0 cursor-pointer place-items-center rounded-md transition-colors enabled:hover:bg-foreground/10 enabled:hover:text-foreground disabled:cursor-default disabled:opacity-30 aria-pressed:bg-foreground/10 [&>svg]:size-3.5";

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
    <NumberField.Root
      render={<span />}
      className="inline-flex min-w-0 items-center gap-0.5"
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
      {stepper && (
        <NumberField.Decrement aria-label={`Decrease ${label}`} className={ICON_BUTTON}>
          <MinusIcon />
        </NumberField.Decrement>
      )}
      <NumberField.Input
        aria-label={label}
        className={
          stepper
            ? "h-[26px] rounded-md bg-foreground/10 text-center text-xs tabular-nums"
            : "hover:bg-foreground/5 focus:bg-foreground/10 focus:text-foreground h-[26px] min-w-0 rounded-md bg-transparent px-1 text-right text-xs tabular-nums"
        }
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
      {stepper && (
        <NumberField.Increment aria-label={`Increase ${label}`} className={ICON_BUTTON}>
          <PlusIcon />
        </NumberField.Increment>
      )}
    </NumberField.Root>
  );
};
