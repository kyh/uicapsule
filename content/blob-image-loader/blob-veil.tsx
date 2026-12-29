"use client";

import { useEffect, useEffectEvent, useMemo, useRef } from "react";
import { cn } from "cn";
import { useReducedMotion } from "motion/react";
import { createBlobEngine } from "./blob-engine";
import type { BlobEngine } from "./blob-engine";

export interface BlobLookProps {
  /** Hex color of the blob, the hairline and the grid. */
  color?: string;
  /** Hex color of the card. */
  backdrop?: string;
  size?: number;
  speed?: number;
  /** How far apart two drops still melt together. */
  viscosity?: number;
  gloss?: number;
  /** Sparks per second. */
  sparks?: number;
  /** Droplets thrown out when the blob bursts. */
  splash?: number;
  grid?: boolean;
}

interface BlobVeilProps extends BlobLookProps {
  /** Bursts the blob open over whatever is underneath. */
  open: boolean;
  /** Runs once the veil hides everything again. */
  onCovered: () => void;
}

export const BlobVeil = ({
  open,
  onCovered,
  color = "#ff007a",
  backdrop = "#000000",
  size = 1.2,
  speed = 1,
  viscosity = 0.16,
  gloss = 1,
  sparks = 7,
  splash = 9,
  grid = true,
}: BlobVeilProps) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<BlobEngine>(null);
  const calm = useReducedMotion() === true;

  const settings = useMemo(
    () => ({ backdrop, calm, color, gloss, grid, size, sparks, speed, splash, viscosity }),
    [backdrop, calm, color, gloss, grid, size, sparks, speed, splash, viscosity],
  );

  const readSettings = useEffectEvent(() => settings);

  const reportCovered = useEffectEvent(() => {
    onCovered();
  });

  useEffect(() => {
    const canvas = canvasRef.current;

    if (canvas === null) {
      return () => null;
    }

    const engine = createBlobEngine(canvas, readSettings(), () => {
      reportCovered();
    });

    engineRef.current = engine;

    return () => {
      engineRef.current = null;
      engine.dispose();
    };
  }, []);

  useEffect(() => {
    engineRef.current?.configure(settings);
  }, [settings]);

  useEffect(() => {
    engineRef.current?.reveal(open);
  }, [open]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      data-slot="blob-image-loader-veil"
      className={cn("absolute inset-0 size-full", open && "pointer-events-none")}
      onPointerMove={(event) => {
        engineRef.current?.lean(event.clientX, event.clientY);
      }}
      onPointerLeave={() => {
        engineRef.current?.settle();
      }}
      onPointerDown={() => {
        engineRef.current?.poke();
      }}
    />
  );
};
