"use client";

import { Slider as SliderPrimitive } from "@base-ui/react/slider";
import { cn } from "cn";
import { useEffect, useRef } from "react";

import {
  FPS,
  INK,
  TAU,
  art,
  beat,
  clamp,
  hand,
  hash,
  hose,
  isCalm,
  leg,
  lerp,
  place,
  sfx,
  ticks,
  write,
} from "./hose-core";
import { BOX, CANVAS, hoseVariants, useControllable, useHoseCanvas, useLine } from "./hose-react";
import type { HoseSize } from "./hose-react";

type HoseSliderProps = Omit<
  SliderPrimitive.Root.Props,
  "className" | "value" | "defaultValue" | "onValueChange"
> & {
  className?: string;
  size?: HoseSize;
  value?: number;

  defaultValue?: number;
  onValueChange?: (value: number, eventDetails: SliderPrimitive.Root.ChangeEventDetails) => void;
  onLine?: (line: string) => void;
};

const W = 300;
const H = 210;
const G = 190;
const BW = 146;
const BH = (BW * 557) / 620;
const BX = 4;
const BY = 30;

const HOLES = [
  [0.88, 0.8025],
  [0.876, 0.936],
] as const;

const HOLE = [2.4, 4.9] as const;
const Y2 = BY + BH * HOLES[1][1];
const E0 = 178;
const E1 = 282;
const BELL = [BX + BW * 0.84, BY + BH * 0.2] as const;
const GOLD = "#f0b02c";
const LITE = "#ffdf85";

interface Note {
  t: number;
  s: number;
  flip: boolean;
}

const first = (v: number | readonly number[]) => [v].flat()[0] ?? 0;

const lineFor = (val: number, min: number, max: number, label: string, places: number) => {
  if (val >= max) {
    return "All the way out. That is the whole slide, friend.";
  }

  if (val <= min) {
    return "All the way in. He is holding his breath.";
  }

  return `${label} ${val.toFixed(places)}. He can keep this up all day.`;
};

const HoseSlider = ({
  className,
  size,
  onLine,
  value,
  defaultValue,
  onValueChange,
  min = 0,
  max = 100,
  step = 1,
  "aria-label": label = "Slider",
  onPointerDown,
  ...props
}: HoseSliderProps) => {
  const [val, setVal] = useControllable(value, defaultValue ?? (min + max) / 2);
  const say = useLine(onLine);
  const places = (String(step).split(".")[1] ?? "").length;

  const anim = useRef({
    drag: false,
    lastNote: 0,
    notes: new Array<Note>(),
    shown: -1,
    speed: 0,
    toot: -9,
  });

  useEffect(() => {
    say(lineFor(val, min, max, label, places));
  }, [val, min, max, label, places, say]);

  useEffect(() => {
    const release = () => {
      anim.current.drag = false;
    };

    globalThis.addEventListener("pointerup", release);
    globalThis.addEventListener("pointercancel", release);

    return () => {
      globalThis.removeEventListener("pointerup", release);
      globalThis.removeEventListener("pointercancel", release);
    };
  }, []);

  const { boxRef, canvasRef } = useHoseCanvas(W, H, (g, t, dt) => {
    const a = anim.current;
    const calm = isCalm();
    const to = (clamp(val, min, max) - min) / (max - min);

    if (a.shown < 0) {
      a.shown = to;
    }

    const was = a.shown;

    a.shown = calm ? to : lerp(a.shown, to, 1 - Math.exp(-dt * 26));
    a.speed = lerp(a.speed, Math.abs(a.shown - was) / Math.max(dt, 0.001), 0.3);
    const f = Math.floor(t * FPS);
    const bob = calm ? 0 : beat(t, 0.4);
    const puff = clamp(a.speed * 0.6);
    const end = lerp(E0, E1, a.shown);
    const hy = BY - bob * 2;

    if (!calm && a.speed > 1.6 && t - a.toot > 0.9) {
      a.toot = t;
    }

    if (!calm && a.speed > 0.12 && t - a.lastNote > 0.16) {
      a.lastNote = t;
      a.notes.push({ flip: hash(t * 3.3) < 0.5, s: hash(t * 9.1), t });
    }

    a.notes = a.notes.filter((n) => t - n.t < 1.1);

    g.strokeStyle = INK;
    g.lineWidth = 2.2;
    g.beginPath();

    for (let i = 0; i <= 10; i += 1) {
      const x = lerp(E0, E1, i / 10) - 24;

      g.moveTo(x, Y2 + 24);
      g.lineTo(x, Y2 + (i % 5 ? 18 : 13));
    }

    g.stroke();

    leg(g, BX + 44, hy + BH * 0.88, BX + 34, G - 6, -3, { dir: -1, w: 34 });
    leg(g, BX + 76, hy + BH * 0.91, BX + 88, G - 6, 3, { dir: 1, w: 34 });

    const hsx = 1 + 0.035 * puff;
    const hsy = 1 + 0.02 * bob - 0.02 * puff;

    const at = ([px, py]: readonly [number, number]) =>
      [BX + BW / 2 + (px - 0.5) * BW * hsx, hy + BH - (1 - py) * BH * hsy] as const;

    const horn = () => {
      place(g, art("trombone"), BX + BW / 2, hy + BH, BW, { ay: 1, sx: hsx, sy: hsy });
    };

    const tube = (p: Path2D, w: number, ink = 2.3) => {
      g.lineCap = "butt";
      g.strokeStyle = INK;
      g.lineWidth = w;
      g.stroke(p);
      g.strokeStyle = GOLD;
      g.lineWidth = w - ink * 2;
      g.stroke(p);
      g.lineCap = "round";
    };

    horn();
    const [x1, y1] = at(HOLES[0]);
    const [x2, y2] = at(HOLES[1]);

    for (const [x, y] of [
      [x1, y1],
      [x2, y2],
    ] as const) {
      g.save();
      g.beginPath();
      g.ellipse(x, y, HOLE[0], HOLE[1], 0, 0, TAU);
      g.rect(x, y - 12, W, 24);
      g.clip();
      const p = new Path2D();

      p.moveTo(x - HOLE[0] - 1, y);
      p.lineTo(end - 6, y);
      tube(p, 7.6, 1.9);
      g.restore();
    }

    const post = new Path2D();

    post.moveTo(end - 24, y1);
    post.lineTo(end - 24, y1 - 40);
    tube(post, 9);
    g.fillStyle = GOLD;
    g.strokeStyle = INK;
    g.lineWidth = 2.3;
    g.beginPath();
    g.arc(end - 24, y1 - 42, 6.2, 0, TAU);
    g.fill();
    g.stroke();
    g.fillStyle = LITE;
    g.beginPath();
    g.arc(end - 26, y1 - 44, 1.8, 0, TAU);
    g.fill();

    const r = (y2 - y1) / 2;
    const u = new Path2D();

    u.moveTo(end - 42, y1);
    u.lineTo(end, y1);
    u.arc(end, y1 + r, r, -Math.PI / 2, Math.PI / 2);
    u.lineTo(end - 42, y2);
    tube(u, 12.5);
    g.strokeStyle = INK;
    g.lineWidth = 2.4;
    g.beginPath();

    for (const y of [y1, y2]) {
      g.moveTo(end - 42, y - 6.25);
      g.lineTo(end - 42, y + 6.25);
    }

    g.stroke();
    g.strokeStyle = LITE;
    g.lineWidth = 1.8;
    g.beginPath();
    g.moveTo(end - 38, y1 - 2.2);
    g.lineTo(end - 4, y1 - 2.2);
    g.stroke();

    const hx = end - 24;
    const gy = y1 - 22;
    const way = hose(g, BX + BW * 0.27, hy + BH * 0.73, hx - 11, gy, 10 + 3 * a.shown, 7, -0.16);

    g.save();
    g.beginPath();
    g.arc(BX + BW * 0.28, hy + BH * 0.66, BW * 0.2, 0, TAU);
    g.rect(BX + BW * 0.36, hy + BH * 0.585, BW * 0.285, BH * 0.2);
    g.clip();
    horn();
    g.restore();
    hand(g, "fist", hx - 11, gy, way, 25, -1);

    if (a.drag && !calm) {
      ticks(g, end - 24, y1 - 52, 3, 8, 16, -2.3, -0.85, 2.2, Math.floor(f / 4));
    }

    for (const n of a.notes) {
      const kk = Math.floor(((t - n.t) / 1.1) * 13) / 13;

      place(
        g,
        art("note"),
        BELL[0] + 22 + kk * (50 + n.s * 60),
        BELL[1] - 8 - kk * (36 + n.s * 30) + Math.sin(kk * 9 + n.s * 6) * 5,
        24 * (kk < 0.6 ? 1 : 2.5 - 2.5 * kk),
        { flip: n.flip, rot: (n.s - 0.5) * 0.7 },
      );
    }

    const shownValue = clamp(min + Math.round((a.shown * (max - min)) / step) * step, min, max);

    write(g, shownValue.toFixed(places), end - 24, Y2 + 40, 24);

    if (!calm) {
      sfx(g, art("sfx-toot"), 236, 34, 96, Math.floor((t - a.toot) * 12), 0.5, false, -0.05);
    }
  });

  return (
    <SliderPrimitive.Root
      data-slot="hose-slider"
      className={cn(
        hoseVariants({ size }),
        "aspect-[300/210] rounded-[22px] data-disabled:opacity-60 has-[input:focus-visible]:outline-[3px] has-[input:focus-visible]:-outline-offset-[5px] has-[input:focus-visible]:outline-[#251d16] has-[input:focus-visible]:outline-dashed",
        className,
      )}
      min={min}
      max={max}
      step={step}
      {...props}
      value={val}
      onValueChange={(next, details) => {
        const v = first(next);

        setVal(v);
        onValueChange?.(v, details);
      }}
      onPointerDown={(e) => {
        onPointerDown?.(e);
        anim.current.drag = true;
      }}
    >
      <canvas ref={canvasRef} aria-hidden className={CANVAS} />
      <div ref={boxRef} className={cn(BOX, "h-[210px] w-[300px]")}>
        <SliderPrimitive.Control className="absolute top-0 left-[154px] h-full w-[104px] cursor-ew-resize touch-pan-y data-disabled:cursor-not-allowed">
          <SliderPrimitive.Thumb getAriaLabel={() => label} className="top-1/2 size-px opacity-0" />
        </SliderPrimitive.Control>
      </div>
    </SliderPrimitive.Root>
  );
};

export { HoseSlider };
