"use client";

import { cn } from "cn";
import { useEffect, useRef } from "react";
import type { ComponentProps } from "react";

import {
  FPS,
  arm,
  art,
  beat,
  clamp,
  isCalm,
  leg,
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

interface HoseRatingOwnProps {
  className?: string;
  size?: HoseSize;
  value?: number;

  defaultValue?: number;
  onValueChange?: (value: number) => void;
  name?: string;
  disabled?: boolean;
  onLine?: (line: string) => void;
}

type HoseRatingProps = Omit<ComponentProps<"div">, keyof HoseRatingOwnProps> & HoseRatingOwnProps;

const W = 300;
const H = 210;
const G = 192;
const X0 = 48;
const DX = 51;
const SW = 56;
const SH = (SW * 288) / 300;
const CY = 124;

const LINES = [
  "No stars. They are all asleep. Wake one.",
  "One star. He is doing his best up there alone.",
  "Two stars. A duet, technically.",
  "Three stars. Now it’s a number.",
  "Four stars. The fifth one is a heavy sleeper.",
  "Five stars. The whole line is kicking.",
];

const STARS = [1, 2, 3, 4, 5] as const;

const STEP = new Map([
  ["ArrowRight", 1],
  ["ArrowUp", 1],
  ["ArrowLeft", -1],
  ["ArrowDown", -1],
]);

const HoseRating = ({
  className,
  size,
  onLine,
  value,
  defaultValue = 0,
  onValueChange,
  name,
  disabled = false,
  ...props
}: HoseRatingProps) => {
  const [score, setScore] = useControllable(value, defaultValue);
  const n = clamp(Math.round(score), 0, 5);
  const changed = useChangedAt(n);
  const say = useLine(onLine);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);

  useEffect(() => {
    say(LINES[n] ?? "");
  }, [n, say]);

  const pick = (next: number) => {
    const v = clamp(next, 0, 5);

    if (v === n) {
      return;
    }

    setScore(v);
    onValueChange?.(v);
  };

  const { boxRef, canvasRef } = useHoseCanvas(W, H, (g, t) => {
    const calm = isCalm();
    const k0 = (t - changed.current.at) * FPS;
    const was = changed.current.at < 0 ? n : changed.current.prev;

    const drawOff = (x: number, i: number, sink = 0) => {
      const br = calm ? 0 : Math.sin(t * 1.8 + i) * 0.02;
      const y = CY + 32;

      place(g, art("star-1"), x, y + SH / 2, SW * 0.92, {
        ay: 1,
        rot: (i % 2 ? 1 : -1) * 0.06,
        sx: 1 - br + 0.1 * sink,
        sy: 1 + br - 0.16 * sink,
      });

      for (let j = 0; j < 2; j += 1) {
        const q = calm ? 0.3 + j * 0.4 : (t * 0.45 + j / 2 + i * 0.37) % 1;

        write(g, "z", x + 12 + q * 12, y - 26 - q * 26, 11 + q * 8, {
          col: `rgba(37,29,22,${clamp(1.5 - q * 1.5)})`,
          rot: 0.2,
        });
      }
    };

    for (let i = 0; i < 5; i += 1) {
      const x = X0 + i * DX;
      const lit = i < n;
      const fresh = lit && i >= was && !calm;
      const k = k0 - (fresh ? (i - was) * 3 : 0);

      if (fresh && k < 0) {
        drawOff(x, i);
        continue;
      }

      if (!lit) {
        drawOff(x, i, i < was && !calm ? Math.max(0, ring(k0, 8, 1.2, 2.4)) : 0);
        continue;
      }

      const bob = calm ? 0 : beat(t, i * 0.5);
      const pop = fresh ? ring(k, 12) : 0;
      const kick = calm ? 0 : Math.sin(t * Math.PI * 2.1 + i * Math.PI);
      const y = CY - bob * 6;
      const s = 1 + 0.34 * pop;
      const ly = y + SH * 0.17;

      leg(g, x - 8, ly, x - 11 - Math.max(0, kick) * 12, G - 8 - Math.max(0, kick) * 16, -3, {
        dir: -1,
        rot: Math.max(0, kick) * 0.6,
        w: 22,
      });
      leg(g, x + 8, ly, x + 11 + Math.max(0, -kick) * 12, G - 8 - Math.max(0, -kick) * 16, 3, {
        dir: 1,
        rot: Math.max(0, -kick) * 0.6,
        w: 22,
      });
      arm(g, "fist", x - SW * 0.22, y - 3, x - SW * 0.44, y - SH * 0.42 - bob * 3, -4, { w: 17 });
      arm(g, "fist", x + SW * 0.22, y - 3, x + SW * 0.44, y - SH * 0.42 - bob * 3, 4, { w: 17 });

      place(g, art("star-0"), x, y + SH / 2, SW, {
        ay: 1,
        sx: s * (1 - 0.03 * bob),
        sy: s * (1 + 0.04 * bob),
      });

      if (fresh && k >= 0 && k < 8) {
        ticks(g, x, y, 8, 32 + k, 39 + k * 2, 0, Math.PI * 2, 2.2, Math.floor(k / 2));
      }
    }

    if (!calm && n > was) {
      sfx(
        g,
        art("sfx-pop"),
        clamp(X0 + (n - 1) * DX, 60, 240),
        34,
        92,
        Math.floor(k0 / 2),
        0.5,
        false,
        0.06,
      );
    }
  });

  return (
    <div
      data-slot="hose-rating"
      role="radiogroup"
      aria-label="Rating"
      aria-disabled={disabled || undefined}
      className={cn(hoseVariants({ size }), "aspect-[300/210] aria-disabled:opacity-60", className)}
      {...props}
    >
      <canvas ref={canvasRef} aria-hidden className={CANVAS} />
      <div ref={boxRef} className={cn(BOX, "flex h-[210px] w-[300px] px-[22px]")}>
        {STARS.map((i) => (
          <button
            key={i}
            ref={(node) => {
              buttons.current[i - 1] = node;
            }}
            type="button"
            // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a star can be cleared by clicking it again, which a native radio cannot do
            role="radio"
            aria-checked={i === n}
            tabIndex={i === Math.max(1, n) ? 0 : -1}
            disabled={disabled}
            className="flex-1 cursor-pointer rounded-[18px] text-[0px] text-transparent outline-none focus-visible:outline-[3px] focus-visible:-outline-offset-[6px] focus-visible:outline-[#251d16] focus-visible:outline-dashed disabled:cursor-not-allowed"
            onClick={() => {
              pick(n === i ? i - 1 : i);
            }}
            onKeyDown={(e) => {
              const d = STEP.get(e.key) ?? 0;

              if (d) {
                e.preventDefault();
                const next = clamp(n + d, 0, 5);

                pick(next);
                buttons.current[Math.max(0, next - 1)]?.focus();
              }
            }}
          >
            {i === 1 ? "1 star" : `${i} stars`}
          </button>
        ))}
      </div>
      {name === undefined ? null : <input type="hidden" name={name} value={n} />}
    </div>
  );
};

export { HoseRating };
