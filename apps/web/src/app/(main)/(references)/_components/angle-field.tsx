import type { PointerEvent } from "react";
import { cn } from "cn";
import { PROP_ROW, ROW_LABEL } from "#/components/control-row.ts";
import { NumericInput } from "./numeric-input.tsx";

export const AngleField = ({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
}) => {
  const rotate = (e: PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();

    const degrees =
      (Math.atan2(e.clientY - rect.top - rect.height / 2, e.clientX - rect.left - rect.width / 2) *
        180) /
      Math.PI;

    const step = e.shiftKey ? 15 : 1;
    onChange(Math.round(((degrees + 450) % 360) / step) * step);
  };

  return (
    <div className={cn(PROP_ROW, "gap-1 pr-1.5")}>
      <span className={cn(ROW_LABEL, "mr-auto")}>{label}</span>
      <NumericInput label={label} value={value} min={0} max={360} onChange={onChange} />
      <div
        aria-hidden
        className="bg-foreground/10 hover:bg-foreground/15 relative ml-1 size-6 shrink-0 cursor-grab touch-none rounded-full active:cursor-grabbing"
        onPointerDown={(e) => {
          if (e.button === 0) {
            e.currentTarget.setPointerCapture(e.pointerId);
            rotate(e);
          }
        }}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) {
            rotate(e);
          }
        }}
      >
        <span
          className="absolute inset-0 before:absolute before:top-1/2 before:right-0.75 before:h-0.5 before:w-2 before:-translate-y-1/2 before:rounded-full before:bg-foreground"
          style={{ transform: `rotate(${value - 90}deg)` }}
        />
      </div>
    </div>
  );
};
