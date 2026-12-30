"use client";

import { memo, useMemo } from "react";
import type { ComponentProps } from "react";
import { motion, useReducedMotion, useTransform } from "motion/react";
import { cn } from "cn";

import { carve, rectangle } from "./emblems";
import type { Emblem, Ink, Point } from "./emblems";
import type { Gaze } from "./use-gaze";

const GRAIN =
  "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.8' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='0.15'/%3E%3C/svg%3E\")";

const FAR = 236;
const FURTHEST_START = 0.62;

const STROKES = {
  accent: "stroke-(--oracle-accent)",
  ink: "stroke-(--oracle-ink)",
  leaf: "stroke-(--oracle-leaf)",
} as const satisfies Record<Ink, string>;

const FILLS = {
  accent: "fill-(--oracle-accent)",
  ink: "fill-(--oracle-ink)",
  leaf: "fill-(--oracle-leaf)",
} as const satisfies Record<Ink, string>;

const MISPRINT = "3px 0px 0px rgb(184 92 92 / 1), -3px 0px 0px rgb(207 181 59 / 1)";
const REGISTERED = "0px 0px 0px rgb(184 92 92 / 0), 0px 0px 0px rgb(207 181 59 / 0)";

const PANEL = { height: 376, width: 262, x: 29, y: 66 };
const EYE: Point = [PANEL.width / 2, PANEL.height / 2];

const FRAME = [
  { points: rectangle(17, 17, 286, 526), width: 2 },
  { points: rectangle(22.5, 22.5, 275, 515), width: 1 },
  { points: rectangle(PANEL.x, PANEL.y, PANEL.width, PANEL.height), width: 1 },
  { points: rectangle(18, 454, 284, 0).slice(0, 72), width: 2 },
] as const;

const CORNERS = "M32 79V69H42M278 69H288V79M288 429V439H278M42 439H32V429";

export interface OracleCardData {
  numeral: string;
  title: string;
  line: string;
  /** One of `emblems`, or a function that returns your own strokes. */
  emblem: Emblem;
}

export interface Print {
  /** Seconds the woodcut takes to reach the edge of the panel. */
  drawTime: number;
  /** How rough the cut is; 0 is a clean line. */
  roughness: number;
  rays: number;
}

const Paper = ({ className, ...props }: ComponentProps<"span">) => (
  <span
    className={cn(
      "absolute inset-0 block overflow-hidden rounded-[calc(var(--spacing)*1)] border border-(--oracle-ink) bg-(--oracle-paper) text-(--oracle-ink) shadow-[inset_0_0_40px_rgb(0_0_0/0.1),inset_0_0_10px_rgb(78_59_44/0.3)] backface-hidden",
      className,
    )}
    style={{ backgroundImage: GRAIN }}
    {...props}
  />
);

const Eye = ({ gaze, delay }: { gaze: Gaze; delay: number }) => {
  const reduced = useReducedMotion() === true;
  const x = useTransform(gaze.x, [-1, 1], ["-115%", "115%"]);
  const y = useTransform(gaze.y, [-1, 1], ["-48%", "48%"]);

  return (
    <motion.span
      data-slot="oracle-card-eye"
      className="absolute top-[45.36%] left-1/2 -mt-3.75 -ml-7.5 grid h-7.5 w-15 place-items-center overflow-hidden rounded-[50%] border-y-[calc(var(--spacing)*0.75)] border-(--oracle-ink) bg-(--oracle-leaf)"
      initial={reduced ? false : { scaleY: 0.06 }}
      animate={reduced ? { scaleY: 1 } : { scaleY: [0.06, 1, 1, 0.08, 1] }}
      transition={{ delay, duration: 2.6, ease: "easeOut", times: [0, 0.12, 0.86, 0.92, 1] }}
    >
      <motion.span className="block size-3.75 rounded-full bg-(--oracle-ink)" style={{ x, y }} />
    </motion.span>
  );
};

const WoodcutStrokes = ({
  emblem,
  seed,
  delay,
  print: { drawTime, rays, roughness },
}: {
  emblem: OracleCardData["emblem"];
  seed: number;
  delay: number;
  print: Print;
}) => {
  const reduced = useReducedMotion() === true;

  const strokes = useMemo(
    () =>
      emblem(rays).map(({ points, ink = "ink", width = 1.5, fill }, index) => {
        const radii = points.map(([x, y]) => Math.hypot(x, y));
        const start = Math.min(FAR, ...radii) / FAR;
        const reach = Math.min(1, Math.max(points.length * 4, 1) / (FAR * 1.6));

        return {
          d: carve(points, seed * 97 + index, roughness),
          fill,
          ink,
          key: `${index}-${ink}`,
          span: 0.22 + reach * 0.4,
          start: start * FURTHEST_START,
          width,
        };
      }),
    [emblem, rays, roughness, seed],
  );

  return (
    <svg
      data-slot="oracle-card-emblem"
      x={PANEL.x}
      y={PANEL.y}
      width={PANEL.width}
      height={PANEL.height}
      className="overflow-hidden"
    >
      <g transform={`translate(${EYE.join(" ")})`} fill="none" strokeLinejoin="round">
        {strokes.map(({ d, fill, ink, key, span, start, width }) => (
          <motion.path
            key={key}
            d={d}
            strokeWidth={width}
            className={cn(STROKES[ink], fill && FILLS[fill])}
            initial={reduced ? false : { fillOpacity: 0, opacity: 0, pathLength: 0 }}
            animate={{ fillOpacity: 1, opacity: 1, pathLength: 1 }}
            transition={{
              delay: delay + start * drawTime,
              duration: span * drawTime,
              ease: [0.3, 0.1, 0.2, 1],
              fillOpacity: { delay: delay + (start + span) * drawTime, duration: 0.3 },
              opacity: { delay: delay + start * drawTime, duration: 0.01 },
            }}
          />
        ))}
      </g>
    </svg>
  );
};

const Woodcut = memo(WoodcutStrokes);

export interface CardFrontProps {
  card: OracleCardData;
  seed: number;
  gaze: Gaze;
  print: Print;
  /** Seconds before the eye opens and the lines start. */
  delay: number;
}

export const CardFront = ({ card, seed, gaze, print, delay }: CardFrontProps) => {
  const reduced = useReducedMotion() === true;
  const { roughness } = print;

  const frame = useMemo(
    () =>
      FRAME.map(({ points, width }, index) => ({
        d: carve(points, seed * 11 + index + 0.5, roughness * 0.7),
        width,
      })),
    [roughness, seed],
  );

  return (
    <Paper data-slot="oracle-card-front">
      <span className="absolute inset-x-4.5 bottom-4.5 h-21.5 bg-linear-to-b from-(--oracle-leaf)/0 to-(--oracle-leaf)/12" />
      <svg aria-hidden viewBox="0 0 320 560" className="absolute inset-0 size-full" fill="none">
        {frame.map(({ d, width }) => (
          <path key={d} d={d} strokeWidth={width} className="stroke-(--oracle-ink)" />
        ))}
        <path d={CORNERS} className="stroke-(--oracle-accent)" />
        <Woodcut emblem={card.emblem} seed={seed} delay={delay + 0.15} print={print} />
      </svg>
      <span className="absolute inset-x-8 top-8 block truncate text-center [font-family:Cinzel,ui-serif,Georgia,serif] text-[length:calc(var(--spacing)*4.5)] leading-5 font-black tracking-[0.11em]">
        {card.numeral}
      </span>
      <Eye gaze={gaze} delay={delay} />
      <span className="absolute inset-x-7 top-[81.5%] bottom-[4.5%] flex flex-col items-center justify-center gap-1 text-center">
        <motion.span
          className="line-clamp-2 [font-family:Cinzel,ui-serif,Georgia,serif] text-[length:calc(var(--spacing)*5)] leading-[1.15] font-bold tracking-[0.05em] text-balance uppercase"
          initial={reduced ? false : { textShadow: MISPRINT }}
          animate={{ textShadow: REGISTERED }}
          transition={{ delay: delay + 0.25, duration: 0.5, ease: "easeOut" }}
        >
          {card.title}
        </motion.span>
        <motion.span
          className="line-clamp-2 [font-family:'Cormorant_Garamond',ui-serif,Georgia,serif] text-[length:calc(var(--spacing)*4.25)] leading-[1.15] text-balance text-(--oracle-accent) italic"
          initial={reduced ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: delay + 0.5, duration: 0.7 }}
        >
          {card.line}
        </motion.span>
      </span>
    </Paper>
  );
};

export interface CardBackProps {
  title: string;
  footer: string;
}

export const CardBack = ({
  title,
  footer,
  className,
  ...props
}: CardBackProps & Omit<ComponentProps<"span">, keyof CardBackProps>) => (
  <Paper data-slot="oracle-card-back" className={className} {...props}>
    <span className="absolute inset-0 bg-[repeating-linear-gradient(45deg,var(--oracle-ink)_0_1px,transparent_1px_calc(var(--spacing)*1.75)),repeating-linear-gradient(-45deg,var(--oracle-ink)_0_1px,transparent_1px_calc(var(--spacing)*1.75))] opacity-12" />
    <svg aria-hidden viewBox="0 0 320 560" className="absolute inset-0 size-full" fill="none">
      <path
        d="M17 17H303V543H17ZM22.5 22.5H297.5V537.5H22.5Z"
        className="stroke-(--oracle-ink)"
        strokeWidth="1.5"
      />
      <path
        d="M160 118 262 280 160 442 58 280ZM160 132 253 280 160 428 67 280Z"
        className="fill-(--oracle-paper) stroke-(--oracle-ink)"
        strokeWidth="1.5"
      />
      <path
        d="M27 37V27H37M283 27H293V37M293 523V533H283M37 533H27V523"
        className="stroke-(--oracle-accent)"
      />
      <path d="M160 142 246 280 160 418 74 280Z" className="stroke-(--oracle-accent)" />
    </svg>
    <span className="absolute inset-0 flex flex-col items-center justify-center gap-4">
      <span className="max-w-50 truncate border-b-2 border-(--oracle-leaf) bg-(--oracle-paper) px-2 pb-1.5 [font-family:Cinzel,ui-serif,Georgia,serif] text-[length:calc(var(--spacing)*5.5)] leading-tight">
        {title}
      </span>
      <span className="grid size-20 place-items-center border-2 border-(--oracle-ink) bg-(--oracle-paper)">
        <span className="block size-15 bg-[radial-gradient(var(--oracle-ink)_30%,transparent_31%),radial-gradient(var(--oracle-ink)_30%,transparent_31%)] bg-size-[calc(var(--spacing)*2.5)_calc(var(--spacing)*2.5)] bg-position-[0_0,calc(var(--spacing)*1.25)_calc(var(--spacing)*1.25)] opacity-80" />
      </span>
      <span className="max-w-50 truncate bg-(--oracle-paper) px-2 [font-family:'Cormorant_Garamond',ui-serif,Georgia,serif] text-[length:calc(var(--spacing)*3.5)] italic">
        {footer}
      </span>
    </span>
  </Paper>
);
