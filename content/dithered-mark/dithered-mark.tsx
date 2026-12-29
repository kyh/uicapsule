"use client";

import type { ComponentProps, CSSProperties } from "react";
import { motion, useTransform } from "motion/react";
import { cn } from "cn";

import { DEFAULT_CURVE, DEFAULT_LIGHT, describeLight } from "./curve";
import type { Curve, Point } from "./curve";
import type { DitherPattern } from "./dither";
import { MarkCanvas } from "./mark-canvas";
import { MarkStage } from "./mark-stage";
import { useMarkMotion } from "./use-mark-motion";

const FONTS =
  "https://fonts.googleapis.com/css2?family=Inter:wght@500;600&family=JetBrains+Mono:wght@500&display=swap";

const META =
  "[font-family:JetBrains_Mono,SF_Mono,ui-monospace,monospace] text-[10.4px] leading-tight font-medium tracking-[0.05em] uppercase";

const NOTE =
  "[font-family:JetBrains_Mono,SF_Mono,ui-monospace,monospace] text-[9.6px] leading-[1.35] tracking-[0.05em] whitespace-nowrap uppercase";

const WORDMARK = "[font-family:Inter,ui-sans-serif,system-ui,sans-serif] lowercase";
const RULE = "border-(--mark-rule)";

const DEFAULT_SIZES = [128, 64, 32, 16];

const Cross = ({ className }: { className: string }) => (
  <svg
    viewBox="0 0 16 16"
    aria-hidden="true"
    className={cn("absolute size-4 opacity-50", className)}
  >
    <path d="M8 0V16M0 8H16" stroke="currentColor" fill="none" />
  </svg>
);

export interface DitheredMarkProps {
  /** Relights and bends the mark on its own until someone touches it. */
  autoPlay?: boolean;
  /** Tone curve of the shading; higher keeps the shadow side sparse. */
  contrast?: number;
  /** The S-curve's two control points on a 100 by 100 grid. */
  curve?: Curve;
  descriptor?: string;
  /** Light reaching the side that faces away, 0 to 1. */
  fill?: number;
  /** Dot size in CSS pixels. */
  grain?: number;
  /** Shows the bezier arms and handles. */
  guides?: boolean;
  ink?: string;
  label?: string;
  /** Where the light starts on the disc, from -1 to 1 with positive y pointing down. */
  light?: Point;
  /** Moves the opposite control point with the one being dragged. */
  mirror?: boolean;
  name?: string;
  paper?: string;
  pattern?: DitherPattern;
  /** Pixel sizes shown in the scale test. */
  sizes?: readonly number[];
  speed?: number;
  status?: string;
  systemId?: string;
}

export const DitheredMark = ({
  autoPlay = true,
  contrast = 1.35,
  curve = DEFAULT_CURVE,
  descriptor = "AI-native podcast studio",
  fill = 0.2,
  grain = 1,
  guides = true,
  ink = "#111111",
  label = "Primary identity mark",
  light = DEFAULT_LIGHT,
  mirror = true,
  name = "zolune",
  paper = "#eae6df",
  pattern = "stipple",
  sizes = DEFAULT_SIZES,
  speed = 1,
  status = "Status: Final",
  systemId = "Sys.ID: Zolune-mark-01",
  className,
  style,
  ...props
}: DitheredMarkProps & Omit<ComponentProps<"section">, keyof DitheredMarkProps>) => {
  const mark = useMarkMotion({ autoPlay, curve, light, mirror, speed });
  const look = { contrast, fill, grain, ink, paper, pattern };

  const lightReadout = useTransform(() =>
    describeLight({ x: mark.values.lightX.get(), y: mark.values.lightY.get() }),
  );

  const theme: CSSProperties & Record<`--${string}`, string> = {
    "--mark-ink": ink,
    "--mark-paper": paper,
    "--mark-rule": `color-mix(in srgb, ${paper} 15%, transparent)`,
    ...style,
  };

  return (
    <section
      data-slot="dithered-mark"
      aria-label={`${name} identity sheet`}
      className={cn(
        "@container/sheet size-full min-h-[600px] bg-(--mark-ink) text-(--mark-paper) antialiased select-none",
        className,
      )}
      {...props}
      style={theme}
    >
      <link rel="stylesheet" href={FONTS} precedence="default" />
      <div
        className={cn(
          "grid size-full min-h-[inherit] grid-rows-[auto_minmax(0,1fr)_auto_auto] border @4xl/sheet:grid-cols-[minmax(0,1.62fr)_minmax(0,1fr)] @4xl/sheet:grid-rows-[auto_minmax(0,0.82fr)_minmax(0,1fr)]",
          RULE,
        )}
      >
        <header
          className={cn(
            META,
            RULE,
            "flex justify-between gap-6 border-b p-4 @4xl/sheet:col-span-2",
          )}
        >
          <span className="opacity-70">{systemId}</span>
          <span className="opacity-70">{descriptor}</span>
          <span className="opacity-70">{status}</span>
        </header>

        <div
          data-slot="dithered-mark-hero"
          className={cn(
            RULE,
            "relative [container-type:size] overflow-hidden @4xl/sheet:row-span-2 @4xl/sheet:border-r",
          )}
        >
          <Cross className="top-4 left-4" />
          <Cross className="top-4 right-4" />
          <Cross className="bottom-4 left-4" />
          <Cross className="right-4 bottom-4" />
          <div className="flex size-full flex-col items-center justify-center gap-[4cqh]">
            <MarkStage
              guides={guides}
              look={look}
              mark={mark}
              className="w-[min(62cqw,60cqh)] @4xl/sheet:w-[min(66cqw,64cqh)]"
            />

            <div className="flex flex-col items-center gap-[0.4cqh] text-center">
              <h2
                className={cn(
                  WORDMARK,
                  "text-[clamp(40px,min(15cqw,11cqh),96px)] leading-[1.15] font-medium tracking-[-0.04em] max-w-[88cqw] truncate",
                )}
              >
                {name}
              </h2>
              <p className="[font-family:Inter,ui-sans-serif,system-ui,sans-serif] text-xs font-medium tracking-[0.02em] uppercase">
                {label}
              </p>
            </div>
          </div>
          <motion.p
            className={cn(
              NOTE,
              "absolute top-[11px] left-1/2 -translate-x-1/2 opacity-60 @4xl/sheet:top-auto @4xl/sheet:bottom-[17px]",
            )}
          >
            {lightReadout}
          </motion.p>
        </div>

        <div className={cn(RULE, "grid grid-cols-2 border-t @4xl/sheet:border-t-0")}>
          {(["dark", "light"] as const).map((context) => (
            <div
              key={context}
              data-slot="dithered-mark-context"
              className={cn(
                "flex min-w-0 flex-col gap-4 p-3 @4xl/sheet:p-4",
                context === "light" && "bg-(--mark-paper) text-(--mark-ink)",
              )}
            >
              <p className={cn(META, "opacity-70")}>
                {context === "dark" ? "Fig 01. Dark context" : "Fig 02. Light context"}
              </p>
              <div className="flex flex-1 flex-col items-center justify-center gap-4 @4xl/sheet:gap-8">
                <div className="w-20 @4xl/sheet:w-[120px]">
                  <MarkCanvas
                    look={look}
                    outline={context === "dark" ? 0.22 : 0}
                    values={mark.values}
                  />
                </div>
                <div
                  className={cn(
                    "flex max-w-full items-center gap-3",
                    context === "light" && "flex-row-reverse",
                  )}
                >
                  <div className="w-6 shrink-0">
                    <MarkCanvas look={look} values={mark.values} />
                  </div>
                  <span
                    className={cn(
                      WORDMARK,
                      "min-w-0 truncate text-2xl leading-[1.2] font-semibold tracking-[-0.05em]",
                    )}
                  >
                    {name}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>

        <div
          data-slot="dithered-mark-scale"
          className="flex flex-col gap-5 border-t border-(--mark-ink) bg-(--mark-paper) p-4 text-(--mark-ink) @4xl/sheet:p-6"
        >
          <div className={cn(META, "flex flex-wrap gap-x-8 gap-y-1")}>
            <p className="opacity-70">Fig 03. Scale stability</p>
            <p className="opacity-55">Noise retains integrity at micro scales</p>
          </div>
          <div className="flex flex-1 items-center justify-center">
            <div className="flex items-end gap-6 @4xl/sheet:gap-4 @5xl/sheet:gap-9">
              {sizes.map((size) => (
                <div key={size} className="flex flex-col items-center gap-3">
                  <div style={{ width: size }}>
                    <MarkCanvas look={look} values={mark.values} />
                  </div>
                  <span className={cn(META, "opacity-70")}>{`${String(size)}px`}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
