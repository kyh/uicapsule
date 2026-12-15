"use client";

import { Button } from "@base-ui/react/button";
import { cn } from "cn";
import { useReducedMotion } from "motion/react";
import { useLayoutEffect, useRef } from "react";

import { OBJECT, Shadow, mergeRefs, usePress, useSvgIds } from "./literal-core";

type SpinnerSpeed = "slow" | "normal" | "fast";

const REVS = { fast: 5.5, normal: 1.4, slow: 0.3 } as const;

const SPINNER = {
  fast: { body: ["#FFA3CF", "#FF6FB0"], cap: "#F25FA2", edge: "#DC4F8D" },
  normal: { body: ["#6CD7F7", "#2DB4E3"], cap: "#22A6D5", edge: "#1B90BF" },
  slow: { body: ["#F8EA70", "#E9D23A"], cap: "#D8C033", edge: "#C8AF28" },
} as const;

const START_ANGLE = { fast: 0, normal: -24, slow: 8 } as const;

const LOBE_R = 20;
const LOBE_D = 30;
const FILLET_R = 13;

const polar = (deg: number, r: number) => {
  const a = (deg * Math.PI) / 180;

  return { x: 60 + Math.cos(a) * r, y: 60 + Math.sin(a) * r };
};

const LOBES = [-90, 30, 150].map((deg) => ({ ...polar(deg, LOBE_D), deg }));

const filletDistance = (() => {
  const reach = LOBE_R + FILLET_R;
  const half = LOBE_D * Math.cos(Math.PI / 3);

  return half + Math.sqrt(half * half - LOBE_D * LOBE_D + reach * reach);
})();

const toward = (from: { x: number; y: number }, to: { x: number; y: number }) => {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = Math.hypot(dx, dy);

  return { x: from.x + (dx / length) * LOBE_R, y: from.y + (dy / length) * LOBE_R };
};

const fmt = (p: { x: number; y: number }) => `${p.x.toFixed(2)} ${p.y.toFixed(2)}`;

const BODY = (() => {
  let d = "";

  for (const [i, lobe] of LOBES.entries()) {
    const next = LOBES[(i + 1) % LOBES.length] ?? lobe;
    const fillet = polar(lobe.deg + 60, filletDistance);
    const prevFillet = polar(lobe.deg - 60, filletDistance);
    const enter = toward(lobe, prevFillet);
    const leave = toward(lobe, fillet);
    const arrive = toward(next, fillet);

    d += i === 0 ? `M${fmt(enter)}` : "";
    d += `A${LOBE_R} ${LOBE_R} 0 1 1 ${fmt(leave)}`;
    d += `A${FILLET_R} ${FILLET_R} 0 0 0 ${fmt(arrive)}`;
  }

  return `${d}Z`;
})();

const LAYER = "absolute inset-0 size-full overflow-visible";

const SPIN = "absolute inset-0 block will-change-transform";

const FLICK = 3.6;

const FLICK_CAP = { fast: 9, normal: 4.2, slow: 1.1 } as const;

const DECAY = 1.7;

const clamp01 = (v: number) => Math.min(Math.max(v, 0), 1);

const round = (v: number) => String(Math.round(v * 100) / 100);

interface SpinnerOwnProps {
  speed?: SpinnerSpeed;
  spinning?: boolean;
}

type LiteralSpinnerProps = Omit<Button.Props, keyof SpinnerOwnProps | "children" | "className"> &
  SpinnerOwnProps & { className?: string };

const BLUR_LEVELS = [
  [3, 1.5],
  [4.5, 2.5],
] as const;

const LiteralSpinner = ({
  className,
  speed = "normal",
  spinning = true,
  onClick,
  ...props
}: LiteralSpinnerProps) => {
  const reduce = useReducedMotion() === true;
  const id = useSvgIds();
  const color = SPINNER[speed];
  const [scope, press] = usePress();
  const rootRef = useRef<HTMLButtonElement>(null);
  const edgeRef = useRef<HTMLSpanElement>(null);
  const rotorRef = useRef<HTMLSpanElement>(null);
  const trailRef = useRef<HTMLSpanElement>(null);
  const discRef = useRef<SVGCircleElement>(null);
  const arcsRef = useRef<SVGGElement>(null);
  const omega = useRef<number>(REVS[speed]);
  const angle = useRef<number>(START_ANGLE[speed]);
  const wake = useRef<(() => void) | null>(null);

  useLayoutEffect(() => {
    const root = rootRef.current;
    const base = spinning ? REVS[speed] : 0;
    let frame = 0;
    let last = performance.now();
    let visible = true;
    let unit = (root?.clientWidth ?? 120) / 120;

    const set = (el: Element | null, name: string, value: string) => {
      if (el !== null && el.getAttribute(name) !== value) {
        el.setAttribute(name, value);
      }
    };

    const style = (el: HTMLElement | null, transform: string, opacity: string, blur: number) => {
      if (el === null) {
        return;
      }

      el.style.transform = transform;
      el.style.opacity = opacity;
      el.style.filter = blur > 0 ? `blur(${round(blur * unit)}px)` : "";
    };

    const paint = () => {
      const w = omega.current;
      const disc = clamp01((w - 2.4) / 2.4);
      const a = angle.current;
      const blur = BLUR_LEVELS.findLast(([at]) => w >= at)?.[1] ?? 0;

      style(
        edgeRef.current,
        `translateY(${round(3 * unit)}px) rotate(${round(a)}deg)`,
        round(1 - disc * 0.85),
        blur,
      );
      style(rotorRef.current, `rotate(${round(a)}deg)`, round(1 - disc * 0.75), blur);
      style(
        trailRef.current,
        `rotate(${round(a - Math.min(w * 9, 40))}deg)`,
        round(clamp01((w - base - 0.1) / 1.5) * 0.5 * (1 - disc)),
        blur + 1.5,
      );
      set(discRef.current, "opacity", round(disc * 0.92));
      set(arcsRef.current, "opacity", round(clamp01((w - 3.4) / 1.6)));
      set(arcsRef.current, "transform", `rotate(${round(a * 0.15)} 60 60)`);
    };

    const tick = (now: number) => {
      frame = 0;
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      omega.current = base + (omega.current - base) * Math.exp(-dt / DECAY);
      angle.current = (angle.current + omega.current * 360 * dt) % 360;
      paint();

      if (visible && !reduce && (spinning || omega.current > 0.02)) {
        frame = requestAnimationFrame(tick);
      }
    };

    const start = () => {
      if (frame === 0 && visible && !reduce) {
        last = performance.now();
        frame = requestAnimationFrame(tick);
      }
    };

    wake.current = start;

    const observer = new IntersectionObserver(([entry]) => {
      visible = entry?.isIntersecting ?? true;
      start();
    });

    const resize = new ResizeObserver(() => {
      unit = (root?.clientWidth ?? 120) / 120;
      paint();
    });

    if (root !== null) {
      observer.observe(root);
      resize.observe(root);
    }

    omega.current = Math.max(omega.current, base);
    paint();
    start();

    return () => {
      observer.disconnect();
      resize.disconnect();
      cancelAnimationFrame(frame);
      frame = 0;
    };
  }, [speed, spinning, reduce]);

  return (
    <Button
      data-slot="literal-spinner"
      data-speed={speed}
      data-spinning={spinning ? "" : undefined}
      aria-label={`Fidget spinner, ${speed}`}
      className={cn(OBJECT, className)}
      {...props}
      ref={mergeRefs(rootRef, props.ref)}
      onClick={(event) => {
        onClick?.(event);

        if (!event.defaultPrevented) {
          press();

          if (!reduce) {
            omega.current = Math.min(omega.current + FLICK, FLICK_CAP[speed]);
            wake.current?.();
          }
        }
      }}
    >
      <span ref={scope} className="relative block size-full">
        <svg viewBox="0 0 120 120" aria-hidden className={LAYER}>
          <defs>
            <radialGradient id={id("disc")} cx="0.5" cy="0.5" r="0.5">
              <stop offset="0.2" stopColor={color.body[1]} />
              <stop offset="0.7" stopColor={color.body[0]} />
              <stop offset="0.95" stopColor={color.body[0]} stopOpacity={0.85} />
              <stop offset="1" stopColor={color.body[0]} stopOpacity={0} />
            </radialGradient>
          </defs>
          <Shadow id={id("shadow")} cy={98} rx={36} ry={6} blur={5} />
          <circle ref={discRef} cx={60} cy={60} r={51} fill={`url(#${id("disc")})`} opacity={0} />
        </svg>
        <span ref={trailRef} className={SPIN}>
          <svg viewBox="0 0 120 120" aria-hidden className={LAYER}>
            <path d={BODY} fill={color.body[0]} />
          </svg>
        </span>
        <span ref={edgeRef} className={SPIN}>
          <svg viewBox="0 0 120 120" aria-hidden className={LAYER}>
            <path d={BODY} fill={color.edge} />
          </svg>
        </span>
        <span ref={rotorRef} className={SPIN}>
          <svg viewBox="0 0 120 120" aria-hidden className={LAYER}>
            <defs>
              <linearGradient id={id("body")} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor={color.body[0]} />
                <stop offset="1" stopColor={color.body[1]} />
              </linearGradient>
              <linearGradient id={id("bearing")} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#F6F6F7" />
                <stop offset="1" stopColor="#B4B8BF" />
              </linearGradient>
            </defs>
            <path d={BODY} fill={`url(#${id("body")})`} />
            {LOBES.map(({ x, y, deg }) => (
              <g key={deg}>
                <circle cx={x} cy={y} r={12.5} fill={`url(#${id("bearing")})`} />
                <circle cx={x} cy={y} r={8.4} fill={color.cap} />
                <circle
                  cx={x}
                  cy={y}
                  r={8.4}
                  fill="none"
                  stroke="#000"
                  strokeWidth={1.2}
                  opacity={0.12}
                />
              </g>
            ))}
          </svg>
        </span>
        <svg viewBox="0 0 120 120" aria-hidden className={LAYER}>
          <defs>
            <linearGradient id={id("steel")} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#F6F6F7" />
              <stop offset="1" stopColor="#B4B8BF" />
            </linearGradient>
            <radialGradient id={id("hub")} cx="0.45" cy="0.4" r="0.6">
              <stop offset="0" stopColor="#F1F2F4" />
              <stop offset="1" stopColor="#D2D5DA" />
            </radialGradient>
          </defs>
          <g
            ref={arcsRef}
            opacity={0}
            fill="none"
            stroke="#fff"
            strokeWidth={2.2}
            strokeLinecap="round"
          >
            <path d="M24 44A40 40 0 0 1 52 21" opacity={0.9} />
            <path d="M96 76A40 40 0 0 1 72 98" opacity={0.9} />
          </g>
          <circle cx={60} cy={62} r={15} fill="#9CA0A8" />
          <circle cx={60} cy={60} r={15} fill={`url(#${id("steel")})`} />
          <circle cx={60} cy={60} r={10.5} fill={`url(#${id("hub")})`} />
          <path
            d="M53 55A9 9 0 0 1 60 51"
            stroke="#fff"
            strokeWidth={1.6}
            strokeLinecap="round"
            fill="none"
          />
        </svg>
      </span>
    </Button>
  );
};

export { LiteralSpinner };

export type { LiteralSpinnerProps, SpinnerSpeed };
