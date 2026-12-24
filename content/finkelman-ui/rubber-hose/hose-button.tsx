"use client";

import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { cn } from "cn";
import { useEffect, useRef } from "react";

import {
  FPS,
  TAU,
  arm,
  art,
  beat,
  burst,
  clamp,
  hoseNow,
  isCalm,
  lerp,
  place,
  ring,
  sfx,
  ticks,
} from "./hose-core";
import { CANVAS, FOCUS, hoseVariants, useHoseCanvas, useLine } from "./hose-react";
import type { HoseSize } from "./hose-react";

type HoseButtonProps = Omit<ButtonPrimitive.Props, "className"> & {
  className?: string;
  size?: HoseSize;
  onLine?: (line: string) => void;
};

const W = 300;
const H = 210;
const G = 190;
const CX = 150;
const BW = 150;
const IDLE_H = (BW * 362) / 420;
const SQ_W = BW * 1.07;
const SQ_H = (SQ_W * 197) / 420;
const DAZE = 3.2;

const LINES = [
  "Confirmed. He’ll feel that tomorrow.",
  "Confirmed again. He is starting to take it personally.",
  "Confirmed. This is, he says, the job.",
];

interface Spring {
  c: number;
  k: number;
  p: number;
  ph: number;
  v: number;
}

interface Pose {
  calm: boolean;
  dazed: boolean;
  hit: boolean;
  t: number;
}

const settle = (sp: Spring, goal: number, dt: number, calm: boolean) => {
  if (calm) {
    sp.p = goal;
    sp.v = 0;

    return;
  }

  const n = Math.max(1, Math.ceil(dt * 240));
  const h = dt / n;

  for (let j = 0; j < n; j += 1) {
    sp.v += ((goal - sp.p) * sp.k - sp.v * sp.c) * h;
    sp.p += sp.v * h;
  }
};

const drawArms = (g: CanvasRenderingContext2D, arms: Spring[], pose: Pose & { dt: number }) => {
  const { calm, dazed, dt, hit, t } = pose;
  const still = calm || hit || dazed;
  const loose = dazed && !calm;
  const daze = dazed ? 1 : 0;

  for (const [i, sp] of arms.entries()) {
    const side = i ? 1 : -1;
    settle(sp, hit ? 1 : 0, dt, calm);
    const { p } = sp;
    const pat = still ? 0 : beat(t, sp.ph) ** 3;
    const sway = loose ? Math.sin(t * 2.6 + i * 2) : 0;
    const hx = lerp(102, 114, p) - daze * 8 + sway * 5;
    const hy = Math.min(G - 4, lerp(G - 6, G - 64, p) - pat * 5);
    const whip = clamp(sp.v * 2.2, -16, 16) + sway * 6 + daze * 8;
    const lean = lerp(0.55, -0.45, clamp(p, -0.2, 1.3)) - pat * 0.25 + daze * (0.35 + sway * 0.12);

    arm(g, "palm", CX + side * 44, G - 11, CX + side * hx, hy, -side * (9 + whip), {
      turn: -side * lean,
      w: 30,
    });
  }
};

const drawBody = (g: CanvasRenderingContext2D, pose: Pose & { k: number }) => {
  const { calm, dazed, hit, k, t } = pose;

  if (hit) {
    place(g, art("bop-1"), CX, G, SQ_W, { ay: 1 });

    return;
  }

  const bob = calm ? 0 : beat(t);
  const wobble = dazed && !calm ? Math.sin(t * 3.1) * 0.035 : 0;
  const shorter = dazed ? 517 / 536 : 1;
  const breathe = dazed ? 0.3 : 1;

  place(g, art(dazed ? "bop-2" : "bop-0"), CX, G, BW, {
    ay: 1,
    rot: wobble,
    sx: 1 - 0.13 * k - 0.012 * bob,
    sy: shorter * (1 + 0.3 * k + 0.035 * bob * breathe),
  });
};

const GROW = [0.3, 0.8, 1.2, 1] as const;

const birdScale = (b: number, calm: boolean) => {
  const left = DAZE * FPS - b;

  if (calm) {
    return 1;
  }

  if (left < 4) {
    return left / 4;
  }

  return GROW[Math.min(3, Math.floor((b - 1) / 2))] ?? 1;
};

const drawBirds = (
  g: CanvasRenderingContext2D,
  { b, calm, k, t }: { b: number; calm: boolean; k: number; t: number },
) => {
  const sc = birdScale(b, calm);
  const f = Math.floor(t * FPS);
  const spin = calm ? 0.6 : t * 5.2;

  const birds = [0, 1, 2]
    .map((i) => {
      const an = spin + (i * TAU) / 3;

      return { i, x: Math.cos(an), y: Math.sin(an) };
    })
    .toSorted((u, v) => u.y - v.y);

  for (const o of birds) {
    const behind = o.y > 0;

    place(
      g,
      art((Math.floor(f / 3) + o.i) % 2 ? "bird-1" : "bird-0"),
      CX + 2 + o.x * 52,
      G - IDLE_H * (1 + 0.3 * k) - 20 + o.y * 10,
      (30 + o.y * 4) * sc,
      { flip: behind, rot: o.x * 0.25 * (behind ? -1 : 1) },
    );
  }
};

const TOP = G - SQ_H + 8;

const fistY = (a: number, b: number) => {
  if (a < 2) {
    return lerp(-70, TOP - 40, a / 2);
  }

  if (b < 0) {
    return TOP - 40 + (a < 4 ? 3 : 0);
  }

  return TOP - 40 - (b + 1) * 62;
};

const drawBop = (
  g: CanvasRenderingContext2D,
  { a, b, calm, hit, seed }: { a: number; b: number; calm: boolean; hit: boolean; seed: number },
) => {
  if (calm) {
    if (hit) {
      sfx(g, art("sfx-bop"), 236, 46, 104, 3, 1, true, 0.06);
    }

    return;
  }

  if (a >= 0 && b < 4) {
    arm(g, "fist", CX - 84, -40, CX + 6, fistY(a, b), 26, { inward: -1, to: Math.PI / 2, w: 62 });
  }

  burst(g, art("spark"), CX, TOP + 14, (a - 2) / 9, 5, {
    a0: -Math.PI * 0.94,
    a1: -Math.PI * 0.06,
    r0: 50,
    r1: 112,
    seed,
    size: 26,
  });

  if (a >= 2 && a < 7) {
    ticks(
      g,
      CX,
      TOP + 20,
      9,
      84 + a * 2,
      98 + a * 3,
      -Math.PI * 0.98,
      -Math.PI * 0.02,
      2.4,
      Math.floor(a / 2),
    );
  }

  sfx(g, art("sfx-bop"), 236, 46, 104, Math.floor((a - 2) / 2), 0.55, false, 0.06);
};

const HoseButton = ({
  className,
  size,
  onLine,
  children = "Confirm",
  disabled,
  onClick,
  onPointerDown,
  onPointerUp,
  onPointerLeave,
  onPointerCancel,
  onBlur,
  onKeyDown,
  onKeyUp,
  ...props
}: HoseButtonProps) => {
  const say = useLine(onLine);

  const s = useRef({
    arms: [
      { c: 11, k: 210, p: 0, ph: 0, v: 0 },
      { c: 9.5, k: 170, p: 0, ph: 0.5, v: 0 },
    ],
    held: false,
    n: 0,
    tDown: -9,
    tUp: -8,
  });

  useEffect(() => {
    say("Go on. Press him.");
  }, [say]);

  const down = () => {
    const st = s.current;

    if (st.held || disabled === true) {
      return;
    }

    st.held = true;
    st.tDown = hoseNow();
    st.tUp = Number.POSITIVE_INFINITY;
  };

  const up = () => {
    const st = s.current;

    if (!st.held) {
      return;
    }

    st.held = false;
    st.tUp = Math.max(hoseNow(), st.tDown + 0.2);
  };

  const { canvasRef } = useHoseCanvas(W, H, (g, t, dt) => {
    const st = s.current;
    const calm = isCalm();
    const a = (t - st.tDown) * FPS;
    const b = (t - st.tUp) * FPS;
    const hit = a >= 2 && b < 1;
    const dazed = !hit && b >= 1 && b < DAZE * FPS;
    const k = calm ? 0 : ring(b - 1);

    drawArms(g, st.arms, { calm, dazed, dt, hit, t });
    drawBody(g, { calm, dazed, hit, k, t });

    if (dazed) {
      drawBirds(g, { b, calm, k, t });
    }

    drawBop(g, { a, b, calm, hit, seed: st.n });
  });

  return (
    <ButtonPrimitive
      data-slot="hose-button"
      className={cn(
        hoseVariants({ size }),
        "aspect-[300/210] cursor-pointer data-disabled:cursor-not-allowed data-disabled:opacity-60",
        FOCUS,
        className,
      )}
      disabled={disabled}
      {...props}
      onPointerDown={(e) => {
        onPointerDown?.(e);
        down();
      }}
      onPointerUp={(e) => {
        onPointerUp?.(e);
        up();
      }}
      onPointerLeave={(e) => {
        onPointerLeave?.(e);
        up();
      }}
      onPointerCancel={(e) => {
        onPointerCancel?.(e);
        up();
      }}
      onBlur={(e) => {
        onBlur?.(e);
        up();
      }}
      onKeyDown={(e) => {
        onKeyDown?.(e);

        if ((e.key === " " || e.key === "Enter") && !e.repeat) {
          down();
        }
      }}
      onKeyUp={(e) => {
        onKeyUp?.(e);
        up();
      }}
      onClick={(e) => {
        onClick?.(e);
        const st = s.current;

        if (!st.held && hoseNow() - st.tDown > 0.5) {
          st.tDown = hoseNow();
          st.tUp = st.tDown + 0.2;
        }

        say(LINES[st.n % LINES.length] ?? "");
        st.n += 1;
      }}
    >
      <canvas ref={canvasRef} aria-hidden className={CANVAS} />
      <span className="sr-only">{children}</span>
    </ButtonPrimitive>
  );
};

export { HoseButton };
