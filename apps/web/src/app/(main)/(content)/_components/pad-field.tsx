import { useRef } from "react";
import type { PointerEvent } from "react";
import { cn } from "cn";

import type { ControlEntry } from "./control-format.ts";
import { PROP_ROW, ROW_LABEL } from "./control-row.ts";
import { NumericInput } from "./numeric-input.tsx";

type PadProps = Extract<ControlEntry, { type: "pad" }> & {
  onChange: (point: { x: number; y: number }) => void;
};

const clamp = (n: number) => Number(Math.max(-1, Math.min(1, n)).toFixed(2));

export const PadField = ({ label, value, onChange }: PadProps) => {
  const origin = useRef(value);

  const update = (event: PointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const x = clamp((2 * (event.clientX - rect.left)) / rect.width - 1);
    const y = clamp(1 - (2 * (event.clientY - rect.top)) / rect.height);
    const horizontal = Math.abs(x - origin.current.x) > Math.abs(y - origin.current.y);
    onChange({
      x: event.shiftKey && !horizontal ? origin.current.x : x,
      y: event.shiftKey && horizontal ? origin.current.y : y,
    });
  };

  const left = `${(1 + value.x) * 50}%`;
  const top = `${(1 - value.y) * 50}%`;

  return (
    <div className={cn(PROP_ROW, "h-[72px] gap-1.5 pr-1.5")}>
      <span className={cn(ROW_LABEL, "mr-auto")} title={label}>
        {label}
      </span>
      <div className="grid gap-1">
        {(["x", "y"] as const).map((axis) => (
          <label
            key={axis}
            className="bg-foreground/5 flex h-7 w-[72px] items-center justify-between rounded-md pl-2 text-[10px] uppercase"
          >
            {axis}
            <NumericInput
              label={`${label} ${axis.toUpperCase()}`}
              value={value[axis]}
              min={-1}
              max={1}
              step={0.01}
              onChange={(n) => {
                onChange({ ...value, [axis]: n });
              }}
            />
          </label>
        ))}
      </div>
      <div
        aria-hidden
        className="relative size-[60px] shrink-0 cursor-crosshair touch-none rounded-md bg-foreground/5 bg-[linear-gradient(to_right,currentColor_1px,transparent_1px),linear-gradient(to_bottom,currentColor_1px,transparent_1px)] bg-size-[10px_10px] text-foreground/6 select-none"
        title="Shift locks one axis. Double-click to center."
        onPointerDown={(event) => {
          if (event.button === 0) {
            origin.current = value;
            event.currentTarget.setPointerCapture(event.pointerId);
            update(event);
          }
        }}
        onPointerMove={(event) => {
          if (event.currentTarget.hasPointerCapture(event.pointerId)) {
            update(event);
          }
        }}
        onDoubleClick={() => {
          onChange({ x: 0, y: 0 });
        }}
      >
        <div
          className="absolute size-3 -translate-1/2 rounded-full border-2 border-background bg-foreground shadow-sm"
          style={{ left, top }}
        />
      </div>
    </div>
  );
};
