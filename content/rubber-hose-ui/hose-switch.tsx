"use client";

import { Switch as SwitchPrimitive } from "@base-ui/react/switch";
import { cn } from "cn";
import { useEffect } from "react";

import {
  FPS,
  TAU,
  arm,
  art,
  beat,
  clamp,
  ease,
  isCalm,
  lerp,
  place,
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

type HoseSwitchProps = Omit<SwitchPrimitive.Root.Props, "className"> & {
  className?: string;
  size?: HoseSize;
  onLine?: (line: string) => void;
};

const W = 300;
const H = 210;
const CX = 150;
const TY = 132;
const TW = 224;
const X0 = CX - 70;
const X1 = CX + 70;
const BY = 112;
const BH = 106;

const drawGlow = (g: CanvasRenderingContext2D, x: number, y: number, t: number, calm: boolean) => {
  g.fillStyle = "rgba(255, 208, 82, .34)";
  g.beginPath();
  g.arc(x, y - 12, 60 + (calm ? 0 : beat(t) * 3), 0, TAU);
  g.fill();
};

const drawRays = (g: CanvasRenderingContext2D, x: number, y: number, t: number, calm: boolean) => {
  const f = calm ? 0 : Math.floor(t * 6) % 2;

  ticks(
    g,
    x,
    y - 12,
    9,
    58,
    70 + f * 4,
    -Math.PI * 1.08 + f * 0.17,
    Math.PI * 0.08 + f * 0.17,
    2.6,
    f,
  );
};

const HoseSwitch = ({
  className,
  size,
  onLine,
  checked,
  defaultChecked = false,
  onCheckedChange,
  ...props
}: HoseSwitchProps) => {
  const [on, setOn] = useControllable(checked, defaultChecked);
  const changed = useChangedAt(on);
  const say = useLine(onLine);

  useEffect(() => {
    say(
      on
        ? "On. He has never been so happy to see anyone."
        : "Off. He was just resting his filament.",
    );
  }, [on, say]);

  const { canvasRef } = useHoseCanvas(W, H, (g, t) => {
    const calm = isCalm();
    const k = (t - changed.current.at) * FPS;
    const m = clamp(k / 5);
    const e = ease.inOut(m);
    const bob = calm ? 0 : beat(t, on ? 0 : 0.5) * (on ? 1 : 0.35);
    const x = on ? lerp(X0, X1, e) : lerp(X1, X0, e);
    const lit = on ? m > 0.55 : m < 0.45;
    const land = calm ? 0 : ring(k - 5, 12);
    const sx = 1 + 0.55 * Math.sin(Math.PI * m) - 0.1 * land;
    const sy = 1 - 0.16 * Math.sin(Math.PI * m) + 0.12 * land + 0.03 * bob;
    const y = BY - bob * (lit ? 5 : 1.5);
    const tilt = (lit ? 0.14 : -0.16) + (on ? -1 : 1) * 0.25 * Math.sin(Math.PI * m);

    if (lit) {
      drawGlow(g, x, y, t, calm);
    }

    place(g, art(lit ? "track-0" : "track-1"), CX, TY, TW);

    if (lit) {
      drawRays(g, x, y, t, calm);
    }

    const up = lit ? clamp((k - 4) / 4) : 0;
    const sh = y + 2;

    if (up > 0) {
      const ay = lerp(sh, y - 62 - bob * 4, up);

      arm(g, "fist", x - 20, sh, x - lerp(36, 58, up), ay, -10, { turn: 0.2, w: 27 });
      arm(g, "fist", x + 20, sh, x + lerp(36, 58, up), ay, 10, { turn: -0.2, w: 27 });
    }

    place(g, art(lit ? "bulb-1" : "bulb-0"), x, y + BH * 0.5, (BH * 320) / 420, {
      ay: 1,
      rot: tilt,
      sx,
      sy,
    });

    if (!calm) {
      sfx(
        g,
        art("sfx-click"),
        on ? 70 : 230,
        40,
        104,
        Math.floor((k - 4) / 2),
        0.55,
        false,
        on ? -0.08 : 0.08,
      );
    }
  });

  return (
    <SwitchPrimitive.Root
      data-slot="hose-switch"
      aria-label="Switch"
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
    </SwitchPrimitive.Root>
  );
};

export { HoseSwitch };
