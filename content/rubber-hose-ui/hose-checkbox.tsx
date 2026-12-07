"use client";

import { Checkbox as CheckboxPrimitive } from "@base-ui/react/checkbox";
import { cn } from "cn";
import { useEffect, useRef } from "react";

import {
  FPS,
  INK,
  TAU,
  arm,
  art,
  beat,
  burst,
  clamp,
  ease,
  hand,
  hash,
  isCalm,
  leg,
  lerp,
  place,
  reach,
  ring,
  sfx,
  ticks,
} from "./hose-core";
import {
  CANVAS,
  FOCUS,
  hoseVariants,
  useChangedAt,
  useControllable,
  useHoseCanvas,
  useLine,
} from "./hose-react";
import type { HoseSize } from "./hose-react";

type HoseCheckboxProps = Omit<CheckboxPrimitive.Root.Props, "className"> & {
  className?: string;
  size?: HoseSize;
  onLine?: (line: string) => void;
};

const W = 300;
const H = 210;
const G = 190;
const CX = 150;
const BW = 98;
const FOOT = G - 8;
const BOT = FOOT - 26;
const POP = [1.4, 0.9, 1.06] as const;

const lineFor = (on: boolean, greeted: boolean) => {
  if (!greeted) {
    return "Tick the box. He’ll do the rest.";
  }

  return on ? "Checked. He did it himself and he is very proud." : "Unchecked. Clean as a whistle.";
};

const rightHand = (on: boolean, k: number, cy: number, bob: number, wipe: number) => {
  if (!on && wipe > 0.02) {
    return { hx: CX + BW / 2 + 4 - wipe * 36, hy: cy + 30 - wipe * 18, sag: 22, turn: -1.6 };
  }

  if (!on) {
    return { hx: CX + BW / 2 - 3, hy: cy + 32, sag: -28, turn: 1.3 };
  }

  const done = clamp((k - 5) / 5);

  if (done > 0) {
    return {
      hx: lerp(CX + 24, CX + BW / 2 + 22, ease.out(done)),
      hy: lerp(cy + 8, cy - 62 - bob * 4, ease.out(done)),
      sag: lerp(-30, 12, done),
      turn: 0,
    };
  }

  const sw = ease.out(clamp(k / 3));

  return {
    hx: lerp(CX + BW / 2 + 40, CX + 24, sw),
    hy: lerp(cy - 50, cy + 8, sw),
    sag: -30,
    turn: 0.6,
  };
};

const markScale = (on: boolean, k: number, calm: boolean) => {
  if (!on) {
    return 1 - clamp(k / 3) * 0.5;
  }

  return calm ? 1 : (POP[Math.min(2, Math.floor(k - 3))] ?? 1);
};

const drawSplat = (g: CanvasRenderingContext2D, k: number, cy: number) => {
  const q = (k - 3) / 9;

  if (q >= 0 && q < 1) {
    g.fillStyle = INK;

    for (let i = 0; i < 8; i += 1) {
      const a = hash(i * 3.3) * TAU;
      const r = 34 + ease.out(q) * (26 + hash(i * 7.7) * 34);
      const d = (2.2 + hash(i * 1.9) * 3.2) * (1 - q);
      const x = CX + 4 + Math.cos(a) * r;
      const y = cy + 12 + Math.sin(a) * r * 0.85 + q * q * 16;

      g.beginPath();
      g.ellipse(x, y, d, d * 0.72, a, 0, TAU);
      g.fill();
    }
  }

  if (k >= 3 && k < 9) {
    ticks(g, CX + 4, cy + 10, 8, 62 + k, 72 + k * 2, 0, TAU, 2.4, Math.floor(k / 2));
  }

  sfx(g, art("sfx-splat"), 62, 44, 106, Math.floor((k - 3) / 2), 0.55, false, -0.1);
};

const HoseCheckbox = ({
  className,
  size,
  onLine,
  checked,
  defaultChecked = false,
  onCheckedChange,
  ...props
}: HoseCheckboxProps) => {
  const [on, setOn] = useControllable(checked, defaultChecked);
  const changed = useChangedAt(on);
  const say = useLine(onLine);
  const greeted = useRef(false);

  useEffect(() => {
    say(lineFor(on, greeted.current));

    greeted.current = true;
  }, [on, say]);

  const { canvasRef } = useHoseCanvas(W, H, (g, t) => {
    const calm = isCalm();
    const k = (t - changed.current.at) * FPS;
    const bob = calm ? 0 : beat(t, 0.15);
    const hit = calm ? 0 : ring(k - 3, 12);
    const sy = 1 + 0.03 * bob - 0.1 * hit;
    const sx = 1 - 0.01 * bob + 0.07 * hit;
    const cy = BOT - (BW * sy) / 2;

    leg(g, CX - 22, BOT - 14, CX - 30, FOOT, -4, { dir: -1, w: 38 });
    leg(g, CX + 22, BOT - 14, CX + 30, FOOT, 4, { dir: 1, w: 38 });

    const wipe = on || calm ? 0 : Math.abs(clamp(1 - k / 6) * Math.sin(k * 1.6));
    const r = rightHand(on, k, cy, bob, wipe);
    const across = on ? r.hx < CX + BW / 2 + 8 : wipe > 0.02;
    const lx = CX - BW / 2 + 3;
    const ly = cy + 32;
    const la = reach(g, CX - BW / 2 + 16, cy - 8, lx, ly, 28, { turn: -1.3, w: 26 });
    const shoulder = cy - (on ? 4 : 8);

    const ra = across
      ? 0
      : reach(g, CX + BW / 2 - 16, shoulder, r.hx, r.hy, r.sag, { turn: r.turn, w: 27 });

    place(g, art(on && k >= 3 ? "box-1" : "box-0"), CX, BOT, BW, { ay: 1, sx, sy });

    if (on ? k >= 3 : k < 3) {
      place(g, art("check"), CX + 4, cy + 12, 84 * markScale(on, k, calm), { rot: -0.06 });
    }

    hand(g, "knuckle", lx, ly, la, 26, 1);

    if (across) {
      arm(g, "knuckle", CX + BW / 2 - 1, cy - 4, r.hx, r.hy, r.sag, {
        inward: -1,
        turn: r.turn,
        w: 27,
      });
    } else {
      hand(g, on ? "fist" : "knuckle", r.hx, r.hy, ra, 27, -1);
    }

    if (calm) {
      return;
    }

    if (on) {
      drawSplat(g, k, cy);
    } else {
      burst(g, art("puff"), CX + 4, cy + 14, (k - 1) / 9, 3, {
        a0: -2.6,
        a1: -0.5,
        r0: 6,
        r1: 46,
        seed: 4,
        size: 34,
      });
    }
  });

  return (
    <CheckboxPrimitive.Root
      data-slot="hose-checkbox"
      aria-label="Checkbox"
      className={cn(
        hoseVariants({ size }),
        "aspect-[300/210] cursor-pointer data-disabled:cursor-not-allowed data-disabled:opacity-60",
        FOCUS,
        className,
      )}
      {...props}
      checked={on}
      onCheckedChange={(next, details) => {
        setOn(next);
        onCheckedChange?.(next, details);
      }}
    >
      <canvas ref={canvasRef} aria-hidden className={CANVAS} />
    </CheckboxPrimitive.Root>
  );
};

export { HoseCheckbox };
