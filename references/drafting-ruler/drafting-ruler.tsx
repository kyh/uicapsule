"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { ComponentProps, CSSProperties, PointerEvent, ReactNode, RefObject } from "react";
import { Button } from "@base-ui/react/button";
import { AnimatePresence, motion, useTransform } from "motion/react";
import { cn } from "cn";

import { AcrylicRuler, RulerLight } from "./acrylic-ruler";
import { MarkInk } from "./pencil-mark";
import type { PencilMark } from "./pencil-mark";
import { PLATE_GUIDES, PlateDrawing } from "./plate-drawing";
import { grabPointer, holdsPointer, RING } from "./pointer-grab";
import { RulerEdgeSlider } from "./ruler-edge";
import type { RulerGuide, RulerSnap } from "./ruler-geometry";
import { asideFor, bodyFor, clamp, lengthText, RULER_HEIGHT } from "./ruler-geometry";
import { RulerPivot } from "./ruler-pivot";
import { RulerPointer } from "./ruler-pointer";
import { useRuler } from "./use-ruler";

export { PLATE_GUIDES, PlateDrawing } from "./plate-drawing";

export type { RulerGuide, RulerSnap, SheetPoint } from "./ruler-geometry";

const FONTS =
  "https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600;700&display=swap";

const KEY_STEPS = new Map<string, readonly [x: number, y: number]>([
  ["ArrowDown", [0, 1]],
  ["ArrowLeft", [-1, 0]],
  ["ArrowRight", [1, 0]],
  ["ArrowUp", [0, -1]],
]);

const SHEET_AREA =
  "absolute top-[calc(var(--cm)*-25)] left-[calc(var(--cm)*-35)] h-[calc(var(--cm)*50)] w-[calc(var(--cm)*70)]";

const GRID =
  "bg-[linear-gradient(rgb(100_116_139/0.2)_1px,transparent_1px),linear-gradient(90deg,rgb(100_116_139/0.2)_1px,transparent_1px),linear-gradient(rgb(100_116_139/0.1)_1px,transparent_1px),linear-gradient(90deg,rgb(100_116_139/0.1)_1px,transparent_1px)] bg-size-[calc(var(--cm)*5)_calc(var(--cm)*5),calc(var(--cm)*5)_calc(var(--cm)*5),var(--cm)_var(--cm),var(--cm)_var(--cm)]";

const placeOf = ({ angle, x, y }: PencilMark, unit: number) =>
  `translate(${String(x * unit)}px, ${String(y * unit)}px) rotate(${String(angle)}deg)`;

const SheetInk = ({ children, grid }: { children: ReactNode; grid: boolean }) => (
  <>
    {grid && <div className={cn(SHEET_AREA, GRID)} />}
    {children ?? <PlateDrawing />}
  </>
);

const useSheet = (ref: RefObject<HTMLElement | null>) => {
  const [sheet, setSheet] = useState({ height: 800, width: 1280 });

  useEffect(() => {
    const root = ref.current;

    if (!root) {
      return () => null;
    }

    const observer = new ResizeObserver(() => {
      setSheet({ height: root.clientHeight, width: root.clientWidth });
    });

    observer.observe(root);

    return () => {
      observer.disconnect();
    };
  }, [ref]);

  return sheet;
};

export interface DraftingRulerProps {
  /** Pencils the guides in on its own until someone takes the ruler. */
  autoPlay?: boolean;
  /** Strength of the bright line the ruler's edge throws on the paper. */
  caustics?: number;
  /** Length of the metric scale. The ruler is cut shorter when the sheet is narrow. */
  centimetres?: number;
  engraving?: string;
  /** How milky the acrylic is, from 0 (clear) to 1. */
  frost?: number;
  grid?: boolean;
  /** Stretches of the drawing the ruler docks to and the demo measures. */
  guides?: readonly RulerGuide[];
  lead?: string;
  leadWeight?: number;
  /** Where the light comes from, in degrees counter-clockwise from the right. */
  light?: number;
  maxMarks?: number;
  model?: string;
  onMeasure?: (centimetres: number) => void;
  paper?: string;
  /** Pixels per centimetre on a roomy sheet. */
  scale?: number;
  snap?: RulerSnap;
  speed?: number;
  tint?: string;
}

/** Children are drawn on the paper, from the sheet's middle, with `--cm` as one centimetre. */
export const DraftingRuler = ({
  autoPlay = true,
  caustics = 0.9,
  centimetres = 19,
  children,
  engraving = "Professional Drafting",
  frost = 0.45,
  grid = true,
  guides = PLATE_GUIDES,
  lead = "#334155",
  leadWeight = 2,
  light = 118,
  maxMarks = 10,
  model = "NO. 582-A",
  onMeasure,
  paper = "#f5f5f4",
  scale = 46,
  snap = "fine",
  speed = 1,
  tint = "#e3e5e8",
  className,
  style,
  ...props
}: DraftingRulerProps & Omit<ComponentProps<"section">, keyof DraftingRulerProps>) => {
  const rootRef = useRef<HTMLElement>(null);
  const help = useId();
  const sheet = useSheet(rootRef);
  const unit = clamp(Math.min(scale, sheet.width / 12.2, sheet.height / 14.5), 12, scale);
  const half = { x: sheet.width / unit / 2, y: sheet.height / unit / 2 };
  const fitted = Math.min(centimetres, Math.max(4, Math.floor(half.x * 2 - 3.2)));
  const body = useMemo(() => bodyFor(fitted), [fitted]);
  const aside = asideFor(guides, body, half.x);

  const ruler = useRuler({
    autoPlay,
    body,
    bounds: { bottom: half.y, left: aside - half.x, right: aside + half.x, top: -half.y },
    guides,
    maxMarks,
    onMeasure,
    snap,
    speed,
  });

  const { angle, grip, hold, keys, lift, marks, pencil, slide, touring, x, y } = ruler;
  const length = body.length * unit;
  const height = RULER_HEIGHT * unit;

  const pose = useTransform(
    () =>
      `translate(${String(x.get() * unit)}px, ${String(y.get() * unit)}px) rotate(${String(angle.get())}deg) scale(${String(1 + lift.get() * 0.006)})`,
  );

  const locate = (event: PointerEvent) => {
    const box = rootRef.current?.getBoundingClientRect();
    const middle = { x: 0, y: 0 };

    if (box) {
      middle.x = box.left + box.width / 2 - aside * unit;
      middle.y = box.top + box.height / 2;
    }

    return { x: (event.clientX - middle.x) / unit, y: (event.clientY - middle.y) / unit };
  };

  const theme: CSSProperties & Record<`--${string}`, string> = {
    ...style,
    "--cm": `${String(unit)}px`,
    backgroundColor: paper,
  };

  return (
    <section
      data-slot="drafting-ruler"
      aria-label="Drafting sheet"
      className={cn(
        "relative size-full min-h-80 overflow-hidden font-[JetBrains_Mono,ui-monospace,SFMono-Regular,Menlo,monospace] antialiased select-none",
        className,
      )}
      {...props}
      style={theme}
      ref={rootRef}
    >
      <link rel="stylesheet" href={FONTS} precedence="default" />
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_10%,rgb(255_255_255/0.6),transparent_60%)]" />
      <div
        className="absolute top-1/2 left-1/2 size-0"
        style={{ transform: `translateX(${String(-aside * unit)}px)` }}
      >
        <div aria-hidden="true" data-slot="drafting-ruler-sheet">
          <SheetInk grid={grid}>{children}</SheetInk>
        </div>

        <AnimatePresence>
          {marks.map((mark) => (
            <motion.div
              key={mark.id}
              data-slot="drafting-ruler-mark"
              className="absolute top-0 left-0 size-0"
              style={{ color: lead, transform: placeOf(mark, unit) }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.28 }}
            >
              <Button
                aria-label={`Erase the ${lengthText(mark.length, mark.edge)} line`}
                onClick={() => {
                  ruler.erase(mark.id);
                  rootRef.current
                    ?.querySelector<HTMLElement>("[data-slot=drafting-ruler-grab]")
                    ?.focus({ preventScroll: true });
                }}
                className={cn(
                  "absolute left-0 h-9 cursor-pointer rounded-[4px] transition-colors duration-150 hover:text-red-500",
                  RING,
                  mark.edge === "cm" ? "-top-7" : "-top-2",
                )}
                style={{ width: mark.length * unit }}
              >
                <MarkInk
                  mark={mark}
                  unit={unit}
                  weight={leadWeight}
                  className={mark.edge === "cm" ? "top-7" : "top-2"}
                />
              </Button>
            </motion.div>
          ))}
        </AnimatePresence>

        <RulerLight body={body} caustics={caustics} light={light} ruler={ruler} unit={unit} />

        <motion.div
          data-slot="drafting-ruler-body"
          data-grip={grip}
          className="group/ruler absolute top-0 left-0 size-0"
          style={{ transform: pose }}
        >
          <div
            className="absolute"
            style={{ height, left: -length / 2, top: -height / 2, width: length }}
          >
            <Button
              data-slot="drafting-ruler-grab"
              aria-label="Ruler"
              aria-describedby={`${help}-ruler`}
              onClick={(event) => {
                if (event.detail === 0) {
                  keys.fit();
                }
              }}
              onKeyDown={(event) => {
                const step = KEY_STEPS.get(event.key);

                if (step) {
                  const size = event.shiftKey ? 1 : 0.1;

                  event.preventDefault();
                  keys.move(step[0] * size, step[1] * size);
                } else if (event.key === "Backspace") {
                  event.preventDefault();
                  ruler.undo();
                }
              }}
              onPointerDown={(event) => {
                if (grabPointer(event)) {
                  hold(true);
                  slide.start(locate(event));
                }
              }}
              onPointerMove={(event) => {
                if (holdsPointer(event)) {
                  slide.move(locate(event));
                } else if (event.pointerType === "mouse" && grip === "none" && !touring) {
                  pencil.hover(null, ruler.alongAt(locate(event)));
                }
              }}
              onPointerLeave={(event) => {
                if (!holdsPointer(event) && grip === "none" && !touring) {
                  pencil.leave();
                }
              }}
              onLostPointerCapture={() => {
                hold(false);
                slide.end();
              }}
              className={cn(
                "absolute inset-0 cursor-grab touch-none rounded-[4px] active:cursor-grabbing",
                RING,
              )}
            >
              <AcrylicRuler
                beneath={
                  <>
                    <div className={SHEET_AREA} style={{ backgroundColor: paper }} />
                    <SheetInk grid={grid}>{children}</SheetInk>
                    {marks.map((mark) => (
                      <div
                        key={mark.id}
                        className="absolute top-0 left-0 size-0"
                        style={{ color: lead, transform: placeOf(mark, unit) }}
                      >
                        <MarkInk mark={mark} unit={unit} weight={leadWeight} />
                      </div>
                    ))}
                  </>
                }
                body={body}
                engraving={engraving}
                frost={frost}
                model={model}
                ruler={ruler}
                tint={tint}
                unit={unit}
              />
            </Button>
            <RulerEdgeSlider
              body={body}
              describedBy={`${help}-pencil`}
              edge="cm"
              locate={locate}
              ruler={ruler}
              snap={snap}
            />
            <RulerEdgeSlider
              body={body}
              describedBy={`${help}-pencil`}
              edge="in"
              locate={locate}
              ruler={ruler}
              snap={snap}
            />
            <RulerPivot locate={locate} ruler={ruler} />
          </div>

          <RulerPointer
            lead={lead}
            ruler={ruler}
            stacked={sheet.width < 640}
            unit={unit}
            weight={leadWeight}
            zero={body.zero}
          />
        </motion.div>
      </div>

      <p id={`${help}-ruler`} className="sr-only">
        Arrow keys slide the ruler a millimetre, with Shift a centimetre. Enter fits it to the next
        part of the drawing.
      </p>
      <p id={`${help}-pencil`} className="sr-only">
        Arrow keys move the pencil. Enter puts it down, and Enter again finishes the line. Backspace
        erases the last line.
      </p>
      <output className="sr-only">{ruler.said}</output>
    </section>
  );
};
