"use client";

import { Radio as RadioPrimitive } from "@base-ui/react/radio";
import { RadioGroup as RadioGroupPrimitive } from "@base-ui/react/radio-group";
import { cn } from "cn";
import { useEffect, useRef } from "react";
import type { CSSProperties } from "react";

import {
  FPS,
  art,
  beat,
  clamp,
  faceVersion,
  fitSize,
  isCalm,
  place,
  ring,
  sfx,
  ticks,
  write,
} from "./hose-core";
import {
  BOX,
  CANVAS,
  hoseVariants,
  useChangedAt,
  useControllable,
  useHoseCanvas,
  useLine,
} from "./hose-react";
import type { HoseSize } from "./hose-react";

interface HoseRadioItem {
  value: string;
  label: string;
}

type HoseRadioGroupProps = Omit<
  RadioGroupPrimitive.Props<string>,
  "className" | "style" | "value" | "defaultValue" | "onValueChange"
> & {
  className?: string;
  style?: CSSProperties;
  size?: HoseSize;
  items?: readonly HoseRadioItem[];
  value?: string;

  defaultValue?: string;
  onValueChange?: (value: string, eventDetails: RadioGroupPrimitive.ChangeEventDetails) => void;
  onLine?: (line: string) => void;
};

const W = 300;
const X = 76;
const D = 62;
const Y0 = 60;
const GAP = 90;

const STOCK: readonly HoseRadioItem[] = [
  { label: "Option A", value: "a" },
  { label: "Option B", value: "b" },
];

const HoseRadioGroup = ({
  className,
  size,
  onLine,
  items = STOCK,
  value,
  defaultValue,
  onValueChange,
  style,
  disabled,
  ...props
}: HoseRadioGroupProps) => {
  const [sel, setSel] = useControllable(value, defaultValue ?? items[0]?.value ?? "");

  const index = Math.max(
    0,
    items.findIndex((item) => item.value === sel),
  );

  const changed = useChangedAt(index);
  const say = useLine(onLine);
  const greeted = useRef(false);
  const type = useRef({ key: "", size: 28 });
  const height = Y0 * 2 + GAP * (items.length - 1);

  useEffect(() => {
    const now = items[index]?.label ?? "";
    const was = items[changed.current.prev]?.label ?? "";

    say(
      greeted.current
        ? `${now}. ${was} has gone back to sleep already.`
        : "Only one of them gets to be awake.",
    );

    greeted.current = true;
  }, [index, items, changed, say]);

  const { boxRef, canvasRef } = useHoseCanvas(W, height, (g, t) => {
    const calm = isCalm();
    const k = (t - changed.current.at) * FPS;
    const ty = type.current;

    const key = `${faceVersion()}|${items.map((item) => item.label).join("|")}`;

    if (ty.key !== key) {
      ty.key = key;
      ty.size = fitSize(
        items.map((item) => item.label),
        W - X - 58,
        28,
      );
    }

    for (const [i, item] of items.entries()) {
      const y = Y0 + i * GAP;
      const on = i === index;
      const bob = calm ? 0 : beat(t, i * 0.5);
      const pop = on && !calm ? ring(k, 12) : 0;
      const s = on ? 1 + 0.32 * pop + 0.03 * bob : 0.94 - (calm ? 0 : 0.02 * Math.sin(t * 2.2 + i));

      place(g, art(on ? "radio-0" : "radio-1"), X, y + D / 2 - (on ? bob * 4 : 0), D, {
        ay: 1,
        sx: s * (on ? 1 - 0.02 * bob : 1),
        sy: s,
      });

      if (on && !calm && k >= 0 && k < 9) {
        ticks(g, X, y, 9, 38 + k, 46 + k * 2.2, 0.75, Math.PI * 2 - 0.75, 2.4, Math.floor(k / 2));
      }

      if (!on) {
        for (let j = 0; j < 3; j += 1) {
          const q = calm ? j / 3 : (t * 0.5 + j / 3) % 1;

          write(g, "z", X + 24 + q * 22 + Math.sin(q * 6) * 3, y - 22 - q * 22, 13 + q * 9, {
            col: `rgba(37,29,22,${clamp(1.4 - q * 1.4)})`,
            rot: 0.2,
          });
        }
      }

      write(g, item.label, X + 50, y + 2, ty.size, { align: "left" });
    }

    if (!calm) {
      sfx(g, art("sfx-pop"), 250, Y0 + index * GAP - 40, 80, Math.floor(k / 2), 0.5, false, 0.07);
    }
  });

  return (
    <RadioGroupPrimitive
      data-slot="hose-radio-group"
      aria-label="Options"
      className={cn(hoseVariants({ size }), "data-disabled:opacity-60", className)}
      style={{ aspectRatio: `${W} / ${height}`, ...style }}
      disabled={disabled}
      {...props}
      value={items[index]?.value ?? ""}
      onValueChange={(next, details) => {
        setSel(next);
        onValueChange?.(next, details);
      }}
    >
      <canvas ref={canvasRef} aria-hidden className={CANVAS} />
      <div ref={boxRef} className={BOX} style={{ height, width: W }}>
        {items.map((item, i) => (
          <RadioPrimitive.Root
            key={item.value}
            data-slot="hose-radio-group-item"
            value={item.value}
            aria-label={item.label}
            className="absolute right-0 left-0 h-[90px] cursor-pointer rounded-[22px] outline-none focus-visible:outline-[3px] focus-visible:-outline-offset-[8px] focus-visible:outline-[#251d16] focus-visible:outline-dashed data-disabled:cursor-not-allowed"
            style={{ top: Y0 - GAP / 2 + i * GAP }}
          />
        ))}
      </div>
    </RadioGroupPrimitive>
  );
};

export { HoseRadioGroup };

export type { HoseRadioItem };
