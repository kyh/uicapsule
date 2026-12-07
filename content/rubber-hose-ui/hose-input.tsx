"use client";

import { Input as InputPrimitive } from "@base-ui/react/input";
import { cn } from "cn";
import { useRef } from "react";

import {
  FACE,
  FPS,
  INK,
  TAU,
  arm,
  art,
  beat,
  clamp,
  hash,
  hoseNow,
  isCalm,
  lerp,
  place,
  ring,
  widthOf,
} from "./hose-core";
import { CANVAS, hoseVariants, useHoseCanvas, useLine } from "./hose-react";
import type { HoseSize } from "./hose-react";

type HoseInputProps = Omit<InputPrimitive.Props, "className" | "size"> & {
  className?: string;
  size?: HoseSize;
  onLine?: (line: string) => void;
};

const W = 300;
const H = 210;
const PH = 98;
const PW = (PH * 236) / 520;
const TX = 31;
const NIB_Y = 150;
const MAXX = 222;

const lineFor = (n: number, max: number) => {
  if (n === 0) {
    return "Type something. The pen is standing by.";
  }

  if (n === 1) {
    return "One letter. He is pacing himself.";
  }

  return max > 0 && n >= max
    ? `${n} letters. That is all the ink he has.`
    : `${n} letters. The pen is thrilled.`;
};

const caretAt = (input: HTMLInputElement, focused: boolean) => {
  if (!focused) {
    return input.value.length;
  }

  try {
    return input.selectionStart ?? input.value.length;
  } catch {
    return input.value.length;
  }
};

const nibTarget = (input: HTMLInputElement, focused: boolean) => {
  const v = input.value;
  const before = v.slice(0, caretAt(input, focused));
  let offset = focused ? 0 : widthOf(input.placeholder, 23) + 6;

  if (v) {
    offset = widthOf(input.type === "password" ? "•".repeat(before.length) : before, 23);
  }

  return clamp(TX + offset - input.scrollLeft, TX, MAXX);
};

const drawInk = (g: CanvasRenderingContext2D, k: number, seed: number, nx: number, ny: number) => {
  const q = k / 8;

  if (q < 0 || q >= 1) {
    return;
  }

  g.fillStyle = INK;

  for (let i = 0; i < 5; i += 1) {
    const an = -Math.PI * (0.15 + hash(i * 3.1 + seed) * 0.7);
    const r = 6 + q * (12 + hash(i * 5.7 + seed) * 16);
    const s = (1.4 + hash(i * 2.3) * 1.8) * (1 - q);

    g.beginPath();
    g.arc(nx + Math.cos(an) * r, ny + Math.sin(an) * r + q * q * 10, s, 0, TAU);
    g.fill();
  }
};

const HoseInput = ({ className, size, onLine, onFocus, onBlur, ...props }: HoseInputProps) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const say = useLine(onLine);
  const anim = useRef({ focused: false, text: "", typed: -9, walked: 0, x: Number.NaN });

  const tell = (text: string, max: number) => {
    say(lineFor(text.length, max));
  };

  const { canvasRef } = useHoseCanvas(W, H, (g, t, dt) => {
    const input = inputRef.current;

    if (!input) {
      return;
    }

    const a = anim.current;
    const calm = isCalm();
    const v = input.value;

    if (v !== a.text || Number.isNaN(a.x)) {
      if (!Number.isNaN(a.x)) {
        a.typed = hoseNow();
      }

      a.text = v;
      tell(v, input.maxLength);
    }

    const tx = nibTarget(input, a.focused);

    if (Number.isNaN(a.x)) {
      a.x = tx;
    }

    const was = a.x;

    a.x = calm ? tx : lerp(a.x, tx, 1 - Math.exp(-dt * 20));

    if (Math.abs(tx - a.x) < 0.3) {
      a.x = tx;
    }

    a.walked += Math.abs(a.x - was);
    const k = (t - a.typed) * FPS;
    const bob = calm ? 0 : beat(t, 0.6);
    const hop = calm ? 0 : Math.max(0, ring(k, 9, 1.1, 2.6));
    const step = Math.sin(a.walked * 0.32);
    const moving = Math.abs(tx - a.x) > 1;
    const nx = a.x + 2;
    const ny = NIB_Y - hop * 9 - (a.focused ? 0 : bob * 2) - (moving ? Math.abs(step) * 3 : 0);
    const rot = (calm ? 0 : ring(k, 10, 1.4, 3) * 0.16) + (moving ? step * 0.09 : 0);

    g.save();
    g.translate(nx, ny);
    g.rotate(rot);
    g.translate(-nx, -ny);
    arm(g, "palm", nx + 15, ny - 48, nx + 50, ny - 74 - bob * 5 - hop * 6, 8, { turn: 0.3, w: 26 });
    place(g, art("pen"), nx, ny, PW, { ax: 0.06, ay: 0.985 });
    g.restore();

    if (!calm) {
      drawInk(g, k, a.typed, nx, ny);
    }
  });

  return (
    <div
      data-slot="hose-input"
      className={cn(
        hoseVariants({ size }),
        "aspect-[300/210] [container-type:inline-size]",
        className,
      )}
    >
      <InputPrimitive
        data-slot="hose-input-field"
        aria-label="Text"
        autoComplete="off"
        spellCheck={false}
        className="absolute top-[53.33%] left-[4.67%] h-[23.8%] w-[76%] rounded-[5.33cqw] border-[1cqw] border-[#251d16] bg-[#fbe7c0] px-[4.67cqw] pb-[0.67cqw] text-[7.67cqw] leading-none text-[#251d16] caret-[#e4472c] shadow-[inset_0_0_0_1.33cqw_#7d9fae,inset_0_0_0_2cqw_#251d16,0_1.33cqw_0_rgba(37,29,22,.22)] outline-none placeholder:text-[#9a8463] focus-visible:shadow-[inset_0_0_0_1.33cqw_#e4472c,inset_0_0_0_2cqw_#251d16,0_1.33cqw_0_rgba(37,29,22,.22)] disabled:cursor-not-allowed disabled:opacity-60"
        style={{ fontFamily: FACE }}
        {...props}
        ref={inputRef}
        onFocus={(e) => {
          onFocus?.(e);
          anim.current.focused = true;
        }}
        onBlur={(e) => {
          onBlur?.(e);
          anim.current.focused = false;
        }}
      />
      <canvas ref={canvasRef} aria-hidden className={cn(CANVAS, "z-[2]")} />
    </div>
  );
};

export { HoseInput };
