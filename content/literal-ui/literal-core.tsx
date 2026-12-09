"use client";

import { useAnimate, useReducedMotion } from "motion/react";
import type { Ref } from "react";
import { useId, useState } from "react";

export const OBJECT =
  "relative inline-grid size-28 shrink-0 cursor-pointer touch-manipulation place-items-center rounded-[28%] outline-hidden transition-transform duration-200 ease-out select-none [-webkit-tap-highlight-color:transparent] hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-solid focus-visible:outline-[var(--literal-focus,#71717a)] data-disabled:cursor-not-allowed data-disabled:hover:translate-y-0";

export const POPUP =
  "origin-[var(--transform-origin)] rounded-xl border border-[var(--literal-line,rgb(24_24_27/0.1))] bg-[var(--literal-surface,#fff)] text-[var(--literal-ink,#18181b)] shadow-[0_12px_32px_rgb(0_0_0/0.14),0_1px_2px_rgb(0_0_0/0.06)] outline-hidden transition-[scale,opacity] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0 motion-reduce:transition-opacity";

export const MONO =
  "font-[family-name:ui-monospace,'SF_Mono','JetBrains_Mono',Menlo,Consolas,monospace]";

export const usePress = () => {
  const [scope, animate] = useAnimate<HTMLSpanElement>();
  const reduce = useReducedMotion() === true;

  const press = () => {
    void animate(scope.current, reduce ? { opacity: [null, 0.55, 1] } : { scale: [null, 0.9, 1] }, {
      duration: 0.28,
      ease: [0.23, 1, 0.32, 1],
    });
  };

  return [scope, press, animate] as const;
};

export const mergeRefs =
  <T,>(...refs: (Ref<T> | undefined)[]) =>
  (node: T | null) => {
    for (const ref of refs) {
      if (ref === null || ref === undefined) {
        continue;
      }

      if ("current" in ref) {
        ref.current = node;
      } else {
        ref(node);
      }
    }
  };

interface ShadowProps {
  id: string;
  cx?: number;
  cy: number;
  rx: number;
  ry: number;
  blur?: number;
}

export const Shadow = ({ id, cx = 60, cy, rx, ry, blur = 4 }: ShadowProps) => (
  <>
    <filter id={id} x="-50%" y="-200%" width="200%" height="500%">
      <feGaussianBlur stdDeviation={blur} />
    </filter>
    <ellipse
      cx={cx}
      cy={cy}
      rx={rx}
      ry={ry}
      filter={`url(#${id})`}
      style={{ fill: "var(--literal-shadow,rgb(24 24 27/0.2))" }}
    />
  </>
);

export const useSvgIds = () => {
  const base = useId().replaceAll(/[^\w-]/gu, "");

  return (name: string) => `literal-${base}-${name}`;
};

export const useControllable = <T,>(
  value: T | undefined,
  defaultValue: T,
  onChange?: (next: T) => void,
) => {
  const [inner, setInner] = useState(defaultValue);
  const current = value ?? inner;

  const set = (next: T) => {
    if (value === undefined) {
      setInner(next);
    }

    onChange?.(next);
  };

  return [current, set] as const;
};

const channel = (hex: string, at: number) => Number.parseInt(hex.slice(at, at + 2), 16) / 255;

interface GrainProps {
  id: string;
  clipPath?: string;
  color: string;
  opacity?: number;
  frequency?: number;
  seed?: number;
}

export const Grain = ({
  id,
  clipPath,
  color,
  opacity = 0.5,
  frequency = 0.72,
  seed = 3,
}: GrainProps) => (
  <>
    <filter id={id} x="0" y="0" width="120" height="120" filterUnits="userSpaceOnUse">
      <feTurbulence type="fractalNoise" baseFrequency={frequency} numOctaves={2} seed={seed} />
      <feColorMatrix
        values={`0 0 0 0 ${channel(color, 1)} 0 0 0 0 ${channel(color, 3)} 0 0 0 0 ${channel(color, 5)} 7 0 0 0 -3.55`}
      />
    </filter>
    <rect width="120" height="120" filter={`url(#${id})`} clipPath={clipPath} opacity={opacity} />
  </>
);

type Point = readonly [number, number];

const fmt = (p: Point) => `${p[0].toFixed(2)} ${p[1].toFixed(2)}`;

const mid = (a: Point, b: Point) => {
  const point: Point = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];

  return point;
};

export const blob = (cx: number, cy: number, radii: readonly number[], turn = 0) => {
  const n = radii.length;

  const points = radii.map((r, i) => {
    const a = (i / n) * Math.PI * 2 + turn;
    const point: Point = [cx + Math.cos(a) * r, cy + Math.sin(a) * r];

    return point;
  });

  const center: Point = [cx, cy];
  const at = (i: number) => points[(i + n) % n] ?? center;
  let d = `M${fmt(mid(at(-1), at(0)))}`;

  for (let i = 0; i < n; i += 1) {
    d += `Q${fmt(at(i))} ${fmt(mid(at(i), at(i + 1)))}`;
  }

  return `${d}Z`;
};
