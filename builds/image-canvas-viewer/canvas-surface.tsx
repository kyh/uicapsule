"use client";

import { useState } from "react";
import type { ComponentProps, RefObject } from "react";
import { cn } from "cn";
import { motion, useTransform } from "motion/react";
import type { MotionValue } from "motion/react";

import { CanvasBackdrop } from "./canvas-backdrop";
import type { Geometry } from "./canvas-math";
import { CanvasPicture } from "./canvas-picture";
import type { CanvasPattern } from "./viewer-context";

interface CanvasSurfaceProps {
  alt: string;
  dragging: boolean;
  geometry: Geometry;
  onAspect: (aspect: number) => void;
  pattern: CanvasPattern;
  patternColor: string;
  patternGap: number;
  radius: number;
  ref: RefObject<HTMLDivElement | null>;
  src: string;
  surfaceProps: ComponentProps<"div">;
  values: Record<"log" | "x" | "y", MotionValue<number>>;
}

export const CanvasSurface = ({
  alt,
  dragging,
  geometry,
  onAspect,
  pattern,
  patternColor,
  patternGap,
  radius,
  ref,
  src,
  surfaceProps,
  values,
}: CanvasSurfaceProps) => {
  const [ringed, setRinged] = useState(false);
  const { log, x, y } = values;
  const scale = useTransform(log, Math.exp);

  return (
    <div
      ref={ref}
      aria-label={`${alt}. Drag or use the arrow keys to pan, plus and minus to zoom, 0 to fit.`}
      data-slot="image-canvas-surface"
      className={cn(
        "absolute inset-0 touch-none overflow-hidden outline-none select-none [-webkit-tap-highlight-color:transparent] [-webkit-touch-callout:none]",
        ringed &&
          "after:pointer-events-none after:absolute after:inset-1 after:rounded-lg after:ring-2 after:ring-blue-500",
        dragging ? "cursor-grabbing" : "cursor-grab",
      )}
      onBlur={() => {
        setRinged(false);
      }}
      onFocus={({ currentTarget }) => {
        setRinged(currentTarget.matches(":focus-visible"));
      }}
      {...surfaceProps}
    >
      {pattern === "none" ? null : (
        <CanvasBackdrop
          color={patternColor}
          gap={patternGap}
          height={geometry.viewHeight}
          log={log}
          pattern={pattern}
          width={geometry.viewWidth}
          x={x}
          y={y}
        />
      )}
      <motion.div
        data-slot="image-canvas-image"
        className="pointer-events-none absolute top-1/2 left-1/2"
        style={{
          height: geometry.imageHeight,
          marginLeft: geometry.imageWidth / -2,
          marginTop: geometry.imageHeight / -2,
          scale,
          width: geometry.imageWidth,
          x,
          y,
        }}
      >
        <CanvasPicture key={src} alt={alt} radius={radius} src={src} onAspect={onAspect} />
      </motion.div>
    </div>
  );
};
