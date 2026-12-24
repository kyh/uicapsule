"use client";

import { Progress as ProgressPrimitive } from "@base-ui/react/progress";
import { cn } from "cn";
import { useEffect, useRef } from "react";

import {
  FPS,
  INK,
  arm,
  art,
  beat,
  burst,
  clamp,
  hash,
  isCalm,
  lerp,
  place,
  ring,
  sfx,
  write,
} from "./hose-core";
import { CANVAS, hoseVariants, useHoseCanvas, useLine } from "./hose-react";
import type { HoseSize } from "./hose-react";

type HoseProgressProps = Omit<ProgressPrimitive.Root.Props, "className"> & {
  className?: string;
  size?: HoseSize;
  onComplete?: () => void;
  onLine?: (line: string) => void;
};

const W = 300;
const H = 210;
const G = 194;
const TW = 240;
const TH = (TW * 234) / 760;
const X0 = 32;
const CY = 116;
const TOP = CY - TH / 2;
const IX0 = X0 + TW * 0.292;
const IX1 = X0 + TW * 0.957;
const IY0 = TOP + TH * 0.375;
const IY1 = TOP + TH * 0.655;
const HEAD = [X0 + TW * 0.155, CY] as const;
const RED = "#ee4f31";

const LINES = [
  "Ready when you are.",
  "Loading. He’s giving it everything he’s got.",
  "Done. He would like a minute.",
] as const;

const lineFor = (v: number) => {
  if (v >= 1) {
    return LINES[2];
  }

  return v > 0 ? LINES[1] : LINES[0];
};

const advance = (a: { v: number; fired: boolean }, to: number, dt: number, calm: boolean) => {
  if (a.v < 0 || calm) {
    a.v = to;
  }

  a.v = lerp(a.v, to, 1 - Math.exp(-dt * 9));

  if (Math.abs(to - a.v) < 0.004) {
    a.v = to;
  }

  if (to < 1) {
    a.fired = false;
  }
};

const lift = (full: boolean, calm: boolean, k: number, t: number) => {
  if (calm) {
    return 0;
  }

  const bob = beat(t, 0.1);

  return full ? -Math.max(0, ring(k, 12, 0.9, 4)) * 10 - bob * 3 : -bob;
};

const reachUp = (calm: boolean, k: number) => (calm ? 1 : clamp(k / 4));

const drawArms = (g: CanvasRenderingContext2D, up: number, shake: number, y: number) => {
  const glove = up ? "fist" : "glove";

  for (const side of [-1, 1] as const) {
    const rise = side < 0 ? 52 : 56;

    arm(
      g,
      glove,
      HEAD[0] + side * 12 + shake,
      HEAD[1] + 12 + y,
      HEAD[0] + side * lerp(side < 0 ? 32 : 30, side < 0 ? 50 : 48, up),
      lerp(G - 10, HEAD[1] - rise + y, up),
      side * lerp(5, 14, up),
      { turn: -side * lerp(0.3, 0.2, up), w: 28 },
    );
  }
};

const drawMercury = (g: CanvasRenderingContext2D, v: number) => {
  if (v <= 0) {
    return;
  }

  const h = IY1 - IY0;
  const x = lerp(IX0, IX1, v);
  const tube = new Path2D();

  tube.roundRect(IX0 - 2, IY0, IX1 - IX0 + 2, h, [0, h / 2, h / 2, 0]);
  g.save();
  g.clip(tube);
  g.fillStyle = RED;
  g.fillRect(IX0 - 4, IY0 - 2, x - IX0 + 4, h + 4);
  g.fillStyle = "rgba(255,255,255,.34)";
  g.fillRect(IX0 - 4, IY0 + 2.5, x - IX0 + 2, 2.6);
  g.strokeStyle = "rgba(37,29,22,.5)";
  g.lineWidth = 1.4;
  g.beginPath();

  for (let i = 1; i < 10; i += 1) {
    const sx = lerp(IX0, IX1, i / 10);

    if (sx < x - 2) {
      g.moveTo(sx, IY0);
      g.lineTo(sx, IY1);
    }
  }

  g.stroke();

  if (v < 1) {
    g.strokeStyle = INK;
    g.lineWidth = 2.4;
    g.beginPath();
    g.moveTo(x, IY0 - 1);
    g.lineTo(x, IY1 + 1);
    g.stroke();
  }

  g.restore();
};

const drawPhew = (g: CanvasRenderingContext2D, k: number, calm: boolean) => {
  if (calm) {
    sfx(g, art("sfx-phew"), 216, 40, 110, 3, 1, true, -0.05);

    return;
  }

  burst(g, art("puff"), HEAD[0], HEAD[1] - 40, k / 12, 2, {
    a0: -2.2,
    a1: -0.9,
    r0: 8,
    r1: 44,
    seed: 3,
    size: 28,
    spin: 0.2,
  });
  sfx(g, art("sfx-phew"), 216, 40, 110, Math.floor(k / 2), 0.7, false, -0.05);
};

const HoseProgress = ({
  className,
  size,
  onLine,
  onComplete,
  value,
  ...props
}: HoseProgressProps) => {
  const say = useLine(onLine);
  const done = useRef(onComplete);
  const anim = useRef({ doneAt: -9, fired: false, v: -1 });
  const to = clamp((value ?? 0) / 100);

  useEffect(() => {
    done.current = onComplete;
  });

  const { canvasRef } = useHoseCanvas(W, H, (g, t, dt) => {
    const a = anim.current;
    const calm = isCalm();

    advance(a, to, dt, calm);

    if (a.v >= 1 && !a.fired) {
      a.fired = true;
      a.doneAt = t;
      done.current?.();
    }

    const { v } = a;

    say(lineFor(v));
    const f = Math.floor(t * FPS);
    const k = (t - a.doneAt) * FPS;
    const full = v >= 1;
    const work = v > 0 && !full && !calm;
    const shake = work ? (hash(f * 1.7) - 0.5) * 2.2 : 0;
    const y = lift(full, calm, k, t);
    const up = full ? reachUp(calm, k) : 0;

    drawArms(g, up, shake, y);
    g.save();
    g.translate(shake, y);
    place(g, art(full || v === 0 ? "thermo-1" : "thermo-0"), X0 + TW / 2, CY, TW);
    drawMercury(g, v);
    g.restore();
    write(g, `${Math.round(v * 100)}%`, 168, CY + 50, 30);

    if (work) {
      burst(g, art("drop"), HEAD[0], HEAD[1] - 26, (f % 16) / 16, 3, {
        a0: -2.7,
        a1: -0.45,
        drop: 22,
        r0: 22,
        r1: 62,
        seed: Math.floor(f / 16),
        size: 15,
        spin: 0.2,
      });
    }

    if (full) {
      drawPhew(g, k, calm);
    }
  });

  return (
    <ProgressPrimitive.Root
      data-slot="hose-progress"
      aria-label="Progress"
      className={cn(hoseVariants({ size }), "aspect-[300/210]", className)}
      value={value}
      {...props}
    >
      <canvas ref={canvasRef} aria-hidden className={CANVAS} />
    </ProgressPrimitive.Root>
  );
};

export { HoseProgress };
