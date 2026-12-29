"use client";

import { useEffect, useMemo, useRef } from "react";
import type { ComponentProps, KeyboardEvent } from "react";
import { Button } from "@base-ui/react/button";
import { cn } from "cn";

import { BOOK, loadCoverFonts, paintCover } from "./cover-art";
import type { CoverCopy, CoverInks } from "./cover-art";
import { useFoilPress } from "./use-foil-press";

const FONTS =
  "https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@500;600&family=Inter:wght@500&display=swap";

const FLAT_SCALE = 2;

export interface ClothBookProps extends Partial<CoverCopy> {
  clothColor?: string;
  foilColor?: string;
  titleFoilColor?: string;
  pigmentColor?: string;
  threadSize?: number;
  weave?: number;
  deboss?: number;
  glint?: number;
  rings?: number;
  size?: number;
  tilt?: number;
  drift?: number;
  pressTime?: number;
  autoPlay?: boolean;
  onStamp?: (coverage: number) => void;
}

const FlatCover = ({ cloth, copy, inks }: { cloth: string; copy: CoverCopy; inks: CoverInks }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const context = canvasRef.current?.getContext("2d");
    let isCurrent = true;

    const paint = () => {
      if (context && isCurrent) {
        context.setTransform(1, 0, 0, 1, 0, 0);
        context.fillStyle = cloth;
        context.fillRect(0, 0, BOOK.width * FLAT_SCALE, BOOK.height * FLAT_SCALE);
        paintCover(context, copy, inks, FLAT_SCALE);
      }
    };

    const repaint = async () => {
      await loadCoverFonts();
      paint();
    };

    paint();
    void repaint();

    return () => {
      isCurrent = false;
    };
  }, [cloth, copy, inks]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      className="absolute inset-0 size-full rounded-xs shadow-2xl"
      height={BOOK.height * FLAT_SCALE}
      width={BOOK.width * FLAT_SCALE}
    />
  );
};

const isPressKey = ({ key }: KeyboardEvent) => key === " " || key === "Enter";

const resolveLook = ({
  clothColor: cloth = "#243447",
  deboss = 1,
  foilColor: foil = "#cfa056",
  glint = 1,
  pigmentColor: pigment = "#9db2c6",
  rings = 5,
  size = 1,
  threadSize: pitch = 3.4,
  titleFoilColor: titleFoil = "#e6e4dc",
  weave = 1,
}: ClothBookProps) => ({
  cloth,
  deboss,
  foil,
  glint,
  pigment,
  pitch,
  rings,
  size,
  titleFoil,
  weave,
});

export const ClothBook = ({
  edition = "First Impression",
  overline = "The",
  title = "Hollow Meridian",
  subtitle = "A field guide to steady light\nand quiet water",
  note = "Bound in linen, set in Garamond\nand stamped by hand",
  author = "Odile Marren",
  clothColor,
  foilColor,
  titleFoilColor,
  pigmentColor,
  threadSize,
  weave,
  deboss,
  glint,
  rings,
  size,
  tilt = 7,
  drift = 1,
  pressTime = 0.9,
  autoPlay = true,
  onStamp,
  className,
  ...props
}: ClothBookProps & Omit<ComponentProps<"div">, keyof ClothBookProps>) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const copy = useMemo(
    () => ({ author, edition, note, overline, subtitle, title }),
    [author, edition, note, overline, subtitle, title],
  );

  const look = resolveLook({
    clothColor,
    deboss,
    foilColor,
    glint,
    pigmentColor,
    rings,
    size,
    threadSize,
    titleFoilColor,
    weave,
  });

  const inks = useMemo(
    () => ({
      foil: look.foil,
      frame: `color-mix(in srgb, ${look.cloth} 70%, black)`,
      pigment: look.pigment,
      title: look.titleFoil,
    }),
    [look.cloth, look.foil, look.pigment, look.titleFoil],
  );

  const { coverage, hold, release, status } = useFoilPress({
    autoPlay,
    canvasRef,
    copy,
    drift,
    look,
    onStamp,
    pressTime,
    tilt,
  });

  return (
    <div
      {...props}
      data-slot="cloth-book"
      className={cn(
        "@container-size relative flex h-[36rem] w-full items-center justify-center overflow-hidden select-none",
        className,
      )}
    >
      <link href={FONTS} precedence="default" rel="stylesheet" />
      <p className="sr-only">{`${overline} ${title}, by ${author}`}</p>
      <canvas
        ref={canvasRef}
        aria-hidden
        className="pointer-events-none absolute inset-0 size-full"
        data-slot="cloth-book-canvas"
      />
      <div
        className="relative"
        style={{
          aspectRatio: `${String(BOOK.width)} / ${String(BOOK.height)}`,
          width: `calc(min(84cqw, ${String((84 * BOOK.width) / BOOK.height)}cqh) * ${String(look.size)})`,
        }}
      >
        {status === "flat" ? (
          <FlatCover cloth={look.cloth} copy={copy} inks={inks} />
        ) : (
          <Button
            aria-label="Hold to stamp the foil"
            className="absolute inset-0 cursor-pointer touch-manipulation rounded-xs outline-0 outline-offset-8 [-webkit-touch-callout:none] focus-visible:outline-2"
            data-slot="cloth-book-press"
            style={{ outlineColor: look.foil }}
            onBlur={release}
            onContextMenu={(event) => {
              event.preventDefault();
            }}
            onKeyDown={(event) => {
              if (isPressKey(event)) {
                event.preventDefault();

                if (!event.repeat) {
                  hold();
                }
              }
            }}
            onKeyUp={(event) => {
              if (isPressKey(event)) {
                release();
              }
            }}
            onPointerCancel={release}
            onPointerDown={(event) => {
              if (event.button === 0) {
                event.currentTarget.setPointerCapture(event.pointerId);
                hold();
              }
            }}
            onPointerUp={release}
          />
        )}
      </div>
      <output className="sr-only">{`Foil coverage ${String(Math.round(coverage * 100))}%`}</output>
    </div>
  );
};
