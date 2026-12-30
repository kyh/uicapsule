"use client";

import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { cn } from "cn";
import { useEffect, useId, useRef } from "react";
import type { ComponentProps, ReactNode } from "react";

import {
  FACE,
  FPS,
  INK,
  art,
  clamp,
  ease,
  faceVersion,
  isCalm,
  lerp,
  place,
  setType,
  sfx,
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

interface HoseTooltipOwnProps {
  className?: string;
  size?: HoseSize;
  content?: string;
  label?: string;
  open?: boolean;

  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  children?: ReactNode;
  onLine?: (line: string) => void;
}

type HoseTooltipProps = Omit<ComponentProps<"div">, keyof HoseTooltipOwnProps> &
  HoseTooltipOwnProps;

const W = 300;
const H = 210;
const REST = [236, 146] as const;
const FROM = [158, 184] as const;
const BAL_W = 160;
const BAL_H = (BAL_W * 368) / 560;
const BW = 62;

const HoseTooltip = ({
  className,
  size,
  content = "Helpful hint!",
  label = "Help",
  open,
  defaultOpen = false,
  onOpenChange,
  children = "?",
  onLine,
  ...props
}: HoseTooltipProps) => {
  const [on, setOn] = useControllable(open, defaultOpen);
  const changed = useChangedAt(on);
  const say = useLine(onLine);
  const tipId = useId();
  const pinned = useRef(false);
  const type = useRef({ key: "", lines: new Array<string>(), size: 26 });

  useEffect(() => {
    say(on ? `${content} Delivered by air.` : "Point at the question mark. Help is on the wing.");
  }, [on, content, say]);

  const show = (next: boolean) => {
    if (next === on) {
      return;
    }

    setOn(next);
    onOpenChange?.(next);
  };

  const { boxRef, canvasRef } = useHoseCanvas(W, H, (g, t) => {
    const calm = isCalm();
    const k = (t - changed.current.at) * FPS;
    const m = calm ? 1 : clamp(k / 10);
    const e = on ? ease.back(m) : 1 - ease.inOut(m);
    const f = Math.floor(t * FPS);
    const ty = type.current;
    const key = `${faceVersion()}|${content}`;

    if (ty.key !== key) {
      const set = setType(content, BAL_W * 0.74, 26, 3);

      type.current = { key, lines: set.lines, size: set.size };
    }

    if (e <= 0.02) {
      return;
    }

    const flap = calm ? 0 : Math.floor(f / 3) % 2;
    const hover = calm ? 0 : Math.sin(t * 5.2) * 4;
    const x = lerp(FROM[0], REST[0], e);
    const y = lerp(FROM[1], REST[1], e) + hover * e;
    const s = lerp(0.15, 1, e);

    const sway = calm
      ? 0
      : Math.sin(t * 2.6) * 0.035 + (on ? Math.max(0, 1 - k / 14) * Math.sin(k * 0.9) * 0.16 : 0);

    g.save();
    g.translate(x, y);
    g.scale(s, s);
    const kx = -100 + sway * 120;
    const ky = -30;
    const cy = ky - BAL_H * 0.49;
    const tcy = cy - BAL_H * 0.08;

    g.strokeStyle = INK;
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(kx, ky - 2);
    g.quadraticCurveTo(kx / 2, ky + 30, 2, 24);
    g.stroke();
    place(g, art("balloon"), kx, cy, BAL_W, { rot: sway - 0.03 });
    const { lines, size: ts } = type.current;

    for (const [i, l] of lines.entries()) {
      write(g, l, kx + (i % 2), tcy + (i - (lines.length - 1) / 2) * ts, ts, { rot: sway - 0.04 });
    }

    place(g, art(flap ? "bird-1" : "bird-0"), 0, flap ? 3 : -3, BW, { ay: 0.55 });
    g.restore();

    if (!calm && on) {
      sfx(g, art("sfx-tweet"), 244, 84, 78, Math.floor((k - 8) / 2), 0.5, false, 0.06);
    }
  });

  return (
    <div
      data-slot="hose-tooltip"
      className={cn(hoseVariants({ size }), "aspect-[300/210]", className)}
      {...props}
    >
      <canvas ref={canvasRef} aria-hidden className={CANVAS} />
      <div ref={boxRef} className={cn(BOX, "h-[210px] w-[300px]")}>
        <ButtonPrimitive
          data-slot="hose-tooltip-trigger"
          aria-label={label}
          aria-describedby={tipId}
          className="absolute bottom-[8px] left-1/2 -ml-[23px] size-[46px] cursor-pointer rounded-full border-[3px] border-[#251d16] bg-[#fbe7c0] pb-[3px] text-[28px] leading-none text-[#251d16] shadow-[0_4px_0_rgba(37,29,22,.25)] outline-none focus-visible:outline-[3px] focus-visible:outline-offset-4 focus-visible:outline-[#251d16] focus-visible:outline-dashed active:translate-y-[3px] active:shadow-[0_1px_0_rgba(37,29,22,.25)]"
          style={{ fontFamily: FACE }}
          onPointerEnter={(e) => {
            if (e.pointerType === "mouse") {
              show(true);
            }
          }}
          onPointerLeave={(e) => {
            if (e.pointerType === "mouse" && !pinned.current) {
              show(false);
            }
          }}
          onFocus={() => {
            show(true);
          }}
          onBlur={() => {
            pinned.current = false;
            show(false);
          }}
          onClick={() => {
            pinned.current = !pinned.current;
            show(pinned.current);
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              pinned.current = false;
              show(false);
            }
          }}
        >
          {children}
        </ButtonPrimitive>
        <span id={tipId} role="tooltip" className="sr-only">
          {content}
        </span>
      </div>
    </div>
  );
};

export { HoseTooltip };
