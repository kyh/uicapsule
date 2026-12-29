"use client";

import { memo, useRef } from "react";
import type { ComponentProps, KeyboardEvent, PointerEvent } from "react";
import { Slider } from "@base-ui/react/slider";
import { cn } from "cn";
import { motion } from "motion/react";

import type { Reading } from "./trainer";

export const ROW_EM = 24 / 11;

const SCANNER_SPRING = { damping: 48, mass: 0.5, stiffness: 900, type: "spring" } as const;

const TRENDS = new Map([
  [-1, "-"],
  [0, ":"],
  [1, "+"],
]);

const FLAG_WORDS = {
  ACT: "",
  BST: ", best loss yet",
  CLP: ", gradient clipped",
  NEW: ", new data shard",
} satisfies Record<Reading["flag"], string>;

const hex = (value: number) => (value % 256).toString(16).toUpperCase().padStart(2, "0");

const describe = ({ accuracy, flag, loss, step }: Reading) =>
  `Step ${step}, loss ${loss.toFixed(3)}, accuracy ${Math.round(accuracy * 100)}%${FLAG_WORDS[flag]}`;

interface RowProps {
  bright: boolean;
  reading: Reading;
  selected: boolean;
}

const RowBase = ({ bright, reading, selected }: RowProps) => (
  <div
    data-selected={selected ? "" : undefined}
    data-slot="hex-telemetry-row"
    className={cn(
      "grid grid-cols-[3.64em_1fr_3.64em] items-center border-b border-(--ht-line) text-(--ht-text)",
      bright && "text-(--ht-ink)",
    )}
    style={{ height: `${ROW_EM}em` }}
  >
    <span
      className={cn(
        "flex h-full items-center justify-center border-r border-(--ht-line)",
        !bright && "text-(--ht-dim)",
      )}
    >
      {hex(reading.step)}
    </span>
    <span className="flex items-center gap-[1ch] pl-[1.09em] tracking-[0.09em] whitespace-nowrap">
      <span>0x{hex(reading.bytes[0])}</span>
      <span>0x{hex(reading.bytes[1])}</span>
      <span
        className={cn(
          reading.flag === "NEW" && "bg-(--ht-ink) text-(--ht-ground)",
          (reading.flag === "CLP" || reading.flag === "BST") && "text-(--ht-ink)",
        )}
      >
        [{reading.flag}]
      </span>
    </span>
    <span
      className={cn(
        "flex h-full items-center justify-center border-l border-(--ht-line)",
        !bright && "text-(--ht-dim)",
      )}
    >
      {TRENDS.get(reading.trend)}
    </span>
  </div>
);

const Row = memo(RowBase);

Row.displayName = "HexTelemetryRow";

export interface HexRegisterProps extends Omit<ComponentProps<"div">, "onSelect"> {
  cursor: number | null;
  live: number;
  oldest: number;
  onPick: (step: number) => void;
  onSteer: (event: KeyboardEvent<HTMLElement>) => void;
  read: (step: number) => Reading | undefined;
  rows: number;
  /** Move the scanner at once, for a scrub it has to keep up with. */
  snap: boolean;
  /** Step on the last row. Fractions put the rows mid-scroll. */
  position: number;
}

export const HexRegister = ({
  className,
  cursor,
  live,
  oldest,
  onPick,
  onSteer,
  position,
  read,
  rows,
  snap,
  ...props
}: HexRegisterProps) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const last = Math.floor(position);
  const drift = position - last;
  const newest = Math.round(position);
  const spoken = read(cursor ?? newest);
  const target = cursor ?? position;
  const scanner = Math.min(rows - 1, Math.max(0, target - position + rows - 1));
  const slots = Array.from({ length: rows + 1 }, (_, slot) => last - rows + 1 + slot);

  const pick = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const slot = ((event.clientY - box.top) / box.height) * rows + drift;

    onPick(last - rows + 1 + Math.min(rows - 1, Math.max(0, Math.floor(slot))));
  };

  return (
    <div data-slot="hex-telemetry-register" className={cn("flex min-w-0 flex-col", className)}>
      <div
        aria-hidden="true"
        className="grid grid-cols-[3.64em_1fr_3.64em] items-center border-b border-(--ht-line) text-center text-(--ht-dim)"
        style={{ height: `${ROW_EM}em` }}
      >
        <span>IDX</span>
        <span className="pl-[1.09em] text-left">WEIGHT_HASH</span>
        <span>ST</span>
      </div>
      <div
        {...props}
        onPointerDown={(event) => {
          pick(event);
          event.preventDefault();
          inputRef.current?.focus({ focusVisible: false, preventScroll: true });
        }}
        onPointerMove={(event) => {
          if (event.pointerType === "mouse") {
            pick(event);
          }
        }}
        className="relative cursor-crosshair overflow-hidden -outline-offset-1 outline-(--ht-ink) has-focus-visible:outline-1"
        style={{ height: `${rows * ROW_EM}em` }}
      >
        <Slider.Root
          orientation="vertical"
          min={oldest}
          max={live}
          value={cursor ?? newest}
          onKeyDownCapture={onSteer}
          className="pointer-events-none absolute inset-0"
        >
          <Slider.Track className="absolute inset-0">
            <Slider.Thumb
              inputRef={inputRef}
              aria-label="Weight register"
              getAriaValueText={() => (spoken === undefined ? "" : describe(spoken))}
              className="size-0 opacity-0"
            />
          </Slider.Track>
        </Slider.Root>
        <div aria-hidden="true" style={{ transform: `translateY(${-drift * ROW_EM}em)` }}>
          {slots.map((step) => {
            const reading = read(step);

            return reading === undefined ? (
              <div key={step} style={{ height: `${ROW_EM}em` }} />
            ) : (
              <Row
                key={step}
                bright={cursor === null ? step === newest : step === cursor}
                reading={reading}
                selected={step === cursor}
              />
            );
          })}
        </div>
        <motion.div
          aria-hidden="true"
          data-slot="hex-telemetry-scanner"
          className="pointer-events-none absolute inset-x-0 top-0 border-y border-(--ht-ink)/20 bg-(--ht-ink)/6"
          style={{ height: `${ROW_EM}em` }}
          initial={false}
          animate={{ y: `${scanner * ROW_EM}em` }}
          transition={snap ? { duration: 0 } : SCANNER_SPRING}
        />
      </div>
    </div>
  );
};
