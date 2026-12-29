"use client";

import { useId, useLayoutEffect, useMemo, useRef, useSyncExternalStore } from "react";
import type { ComponentProps } from "react";
import type { MotionValue } from "motion/react";
import { cn } from "cn";

import { cornerOf, glassPath } from "./glass-geometry";
import type { GlassGeometry } from "./glass-geometry";
import { drawLensMap } from "./lens-map";
import type { LensSlice } from "./lens-map";

type Box = readonly [x: number, y: number, width: number, height: number];

const SLICES: readonly LensSlice[] = [
  "top",
  "bottom",
  "left",
  "right",
  "topLeft",
  "topRight",
  "bottomLeft",
  "bottomRight",
  "span",
  "capLeft",
  "capRight",
];

const pillBox = (slice: LensSlice, { center, pillHeight, pillWidth, top }: GlassGeometry) => {
  const radius = pillHeight / 2;
  const left = center - pillWidth / 2;

  const boxes: Partial<Record<LensSlice, Box>> = {
    capLeft: [left, top, radius, pillHeight],
    capRight: [left + pillWidth - radius, top, radius, pillHeight],
    span: [left + radius - 1, top, pillWidth - pillHeight + 2, pillHeight],
  };

  return boxes[slice];
};

const dropBox = (slice: LensSlice, geometry: GlassGeometry) => {
  const { center, dropHeight, dropTop, dropWidth } = geometry;
  const corner = cornerOf(geometry);
  const left = center - dropWidth / 2;
  const right = left + dropWidth - corner;
  const base = dropTop + dropHeight - corner;
  const across = dropWidth - corner * 2 + 2;
  const along = dropHeight - corner * 2 + 2;

  const boxes: Partial<Record<LensSlice, Box>> = {
    bottom: [left + corner - 1, base, across, corner],
    bottomLeft: [left, base, corner, corner],
    bottomRight: [right, base, corner, corner],
    left: [left, dropTop + corner - 1, corner, along],
    right: [right, dropTop + corner - 1, corner, along],
    top: [left + corner - 1, dropTop, across, corner],
    topLeft: [left, dropTop, corner, corner],
    topRight: [right, dropTop, corner, corner],
  };

  return boxes[slice];
};

const never = () => () => null;

const canRefract = () =>
  /Chrom(?:e|ium)\//u.test(navigator.userAgent) && CSS.supports("backdrop-filter", "url(#lens)");

interface GlassBodyProps {
  /** Splits red and blue at the rim, from 0 to 1. */
  dispersion?: number;
  /** Blur behind the glass, in pixels. */
  frost?: number;
  geometry: MotionValue<GlassGeometry>;
  /** Strength of the coloured rim light, from 0 to 1. */
  glow: MotionValue<number>;
  glowColor?: string;
  /** How far the rim bends the backdrop, in pixels. */
  refraction?: number;
  /** Colour poured into the glass. */
  tint?: string;
  /** Curved share of the corner radius, from 0 to 1. */
  bezel?: number;
}

const CHANNELS = [
  { matrix: "1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0", name: "red", shift: 1 },
  { matrix: "0 0 0 0 0 0 1 0 0 0 0 0 0 0 0 0 0 0 1 0", name: "green", shift: 0 },
  { matrix: "0 0 0 0 0 0 0 0 0 0 0 0 1 0 0 0 0 0 1 0", name: "blue", shift: -1 },
] as const;

/**
 * One sheet of liquid glass shaped by a live outline. In Chromium the rim refracts whatever is
 * behind it through a displacement filter; elsewhere it falls back to a plain backdrop blur.
 */
export const GlassBody = ({
  bezel = 0.7,
  className,
  dispersion = 0.3,
  frost = 3,
  geometry,
  glow,
  glowColor = "#8cbeff",
  refraction = 40,
  tint = "#1a222e",
  ...props
}: GlassBodyProps & Omit<ComponentProps<"div">, keyof GlassBodyProps>) => {
  const id = useId().replaceAll(/[^\w-]/gu, "");
  const rootRef = useRef<HTMLDivElement>(null);
  const refracts = useSyncExternalStore(never, canRefract, () => false);
  const lens = useMemo(() => (refracts ? drawLensMap(bezel) : null), [bezel, refracts]);

  useLayoutEffect(() => {
    const root = rootRef.current;

    if (!root) {
      return () => null;
    }

    const sheet = root.querySelector<HTMLElement>("[data-glass-sheet]");
    const outlines = root.querySelectorAll("[data-glass-outline]");
    const veil = root.querySelector("[data-glass-veil]");
    const slices = root.querySelectorAll<SVGFEImageElement>("[data-lens-slice]");

    const place = (node: Element, box: Box) => {
      const [x, y, width, height] = box;
      node.setAttribute("x", x.toFixed(1));
      node.setAttribute("y", y.toFixed(1));
      node.setAttribute("width", Math.max(width, 0.01).toFixed(1));
      node.setAttribute("height", Math.max(height, 0.01).toFixed(1));
    };

    const draw = (next: GlassGeometry) => {
      const path = glassPath(next);

      for (const outline of outlines) {
        outline.setAttribute("d", path);
      }

      if (sheet) {
        sheet.style.clipPath = `path("${path}")`;
      }

      veil?.setAttribute("y1", `${next.top}`);
      veil?.setAttribute("y2", `${next.top + next.pillHeight}`);

      for (const slice of slices) {
        const name = SLICES.find((item) => item === slice.dataset.lensSlice);
        const box = name && (pillBox(name, next) ?? dropBox(name, next));

        if (box) {
          place(slice, box);
        }
      }
    };

    const shine = (amount: number) => {
      root.style.setProperty("--glass-glow", amount.toFixed(3));
    };

    draw(geometry.get());
    shine(glow.get());

    const stopGeometry = geometry.on("change", draw);
    const stopGlow = glow.on("change", shine);

    return () => {
      stopGeometry();
      stopGlow();
    };
  });

  const split = dispersion > 0 ? CHANNELS : [];

  return (
    <div
      aria-hidden
      data-slot="glass-body"
      data-refracts={refracts ? "" : undefined}
      className={cn("pointer-events-none absolute", className)}
      {...props}
      ref={rootRef}
    >
      <svg className="absolute inset-0 size-full overflow-visible">
        <path
          data-glass-outline
          fill="black"
          className="translate-y-[10px] opacity-30 blur-[15px]"
        />
        <path
          data-glass-outline
          fill="none"
          stroke={glowColor}
          strokeWidth={10}
          className="opacity-[calc(var(--glass-glow)*0.3)] blur-[12px]"
        />
      </svg>

      {lens && (
        <svg className="absolute size-0">
          <filter
            id={`${id}-lens`}
            x="0"
            y="0"
            width="100%"
            height="100%"
            colorInterpolationFilters="sRGB"
          >
            <feFlood floodColor="rgb(128 128 128)" result="flat" />
            {SLICES.map((slice) => (
              <feImage
                key={slice}
                data-lens-slice={slice}
                href={lens[slice]}
                preserveAspectRatio="none"
                result={slice}
              />
            ))}
            <feMerge result="map">
              <feMergeNode in="flat" />
              {SLICES.map((slice) => (
                <feMergeNode key={slice} in={slice} />
              ))}
            </feMerge>
            <feGaussianBlur in="SourceGraphic" stdDeviation={frost} result="frosted" />
            {split.length === 0 && (
              <feDisplacementMap
                in="frosted"
                in2="map"
                scale={refraction * 2}
                xChannelSelector="R"
                yChannelSelector="G"
              />
            )}
            {split.map(({ name, shift }) => (
              <feDisplacementMap
                key={name}
                in="frosted"
                in2="map"
                scale={refraction * 2 * (1 + shift * dispersion * 0.35)}
                xChannelSelector="R"
                yChannelSelector="G"
                result={`${name}-bent`}
              />
            ))}
            {split.map(({ matrix, name }) => (
              <feColorMatrix key={name} in={`${name}-bent`} values={matrix} result={name} />
            ))}
            {split.length > 0 && (
              <>
                <feBlend in="red" in2="green" mode="screen" result="warm" />
                <feBlend in="warm" in2="blue" mode="screen" />
              </>
            )}
          </filter>
        </svg>
      )}

      <div
        data-glass-sheet
        className="absolute inset-0"
        style={{
          WebkitBackdropFilter: `blur(${frost * 3}px) saturate(1.3)`,
          backdropFilter: lens
            ? `url(#${id}-lens) saturate(1.25)`
            : `blur(${frost * 3}px) saturate(1.3)`,
        }}
      />

      <svg className="absolute inset-0 size-full overflow-visible">
        <defs>
          <linearGradient
            data-glass-veil
            id={`${id}-veil`}
            x1="0"
            x2="0"
            gradientUnits="userSpaceOnUse"
          >
            <stop stopColor="white" stopOpacity="0.16" />
            <stop offset="1" stopColor="white" stopOpacity="0.05" />
          </linearGradient>
          <mask id={`${id}-lit`} maskUnits="userSpaceOnUse" x="0" y="0" width="100%" height="100%">
            <path data-glass-outline fill="white" />
            <path data-glass-outline fill="black" className="translate-y-[1.75px]" />
          </mask>
          <mask
            id={`${id}-shaded`}
            maskUnits="userSpaceOnUse"
            x="0"
            y="0"
            width="100%"
            height="100%"
          >
            <path data-glass-outline fill="white" />
            <path data-glass-outline fill="black" className="-translate-y-[2px] blur-[3px]" />
          </mask>
          <clipPath id={`${id}-inside`}>
            <path data-glass-outline />
          </clipPath>
        </defs>
        <path data-glass-outline fill={tint} fillOpacity="0.3" />
        <path data-glass-outline fill={`url(#${id}-veil)`} />
        <rect width="100%" height="100%" fill="black" opacity="0.22" mask={`url(#${id}-shaded)`} />
        <g clipPath={`url(#${id}-inside)`}>
          <path
            data-glass-outline
            fill="none"
            stroke={glowColor}
            strokeWidth={14}
            className="opacity-[calc(var(--glass-glow)*0.24)] blur-[6px]"
          />
          <path
            data-glass-outline
            fill="none"
            stroke="white"
            strokeOpacity="0.24"
            strokeWidth={2}
          />
        </g>
        <rect
          width="100%"
          height="100%"
          fill="white"
          className="opacity-[calc(0.5+var(--glass-glow)*0.2)] blur-[0.4px]"
          mask={`url(#${id}-lit)`}
        />
      </svg>
    </div>
  );
};
