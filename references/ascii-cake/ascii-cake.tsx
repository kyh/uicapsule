"use client";

import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import type { ComponentProps, CSSProperties } from "react";
import { Toggle } from "@base-ui/react/toggle";
import { cn } from "cn";
import { buildCake, FLAME_ROW, MARGIN, PAGE_ROWS, plain } from "./cake-art";
import { CakePage } from "./cake-page";
import { createPrinter, ROW_EM } from "./printer";
import type { Printer, PrinterEvent, PrinterNodes, PrinterSettings } from "./printer";
import { PrinterPanel } from "./printer-panel";
import { useReducedMotion } from "./use-reduced-motion";

export type PaperStock = "green-bar" | "plain";

export interface AsciiCakeProps {
  /** Seconds a finished cake waits before a draught blows it out. 0 leaves it to the visitor. */
  autoBlow?: number;
  /** How many candles stand on the cake, 1 to 10. */
  candles?: number;
  /** Color of the surface behind the paper. */
  desk?: string;
  /** Ribbon color of the flames. */
  flame?: string;
  /** Ribbon color of everything else. */
  ink?: string;
  /** Line printed under the cake. */
  message?: string;
  /** Adds a MIC key, so a real breath can blow the candles out once it is pressed. Needs a page allowed to use the microphone, which a sandboxed frame is not. */
  microphone?: boolean;
  /** Name iced on the middle tier. Leave it empty for a plain cake. */
  name?: string;
  /** Paper color. */
  paper?: string;
  /** How much wind a flame survives. */
  resistance?: number;
  /** Characters printed per second. */
  speed?: number;
  /** Continuous stationery, blank or with green bars. */
  stock?: PaperStock;
  /** Characters across the cake. Narrow containers use fewer. */
  width?: number;
}

const noop = () => null;

const GLYPH_EM = 0.6;
const STRIP_EM = 2.6;
const PANEL = 48;
const NARROWEST = 56;
const FONT = '"Courier New", Courier, "Liberation Mono", "Lucida Sans Typewriter", monospace';

const pageLength: CSSProperties & Record<"--page", string> = {
  "--page": `${PAGE_ROWS * ROW_EM}em`,
};

interface State {
  layer: number;
  out: number[];
  phase: "printed" | "printing";
}

const start: State = { layer: 0, out: [], phase: "printing" };

const reduce = (state: State, event: PrinterEvent) => {
  switch (event.type) {
    case "candle": {
      return {
        ...state,
        out: event.lit
          ? state.out.filter((index) => index !== event.index)
          : [...state.out, event.index],
      };
    }

    case "layer": {
      return { ...state, layer: event.layer };
    }

    case "printed": {
      return { ...start, phase: "printed" as const };
    }

    case "printing": {
      return start;
    }

    default: {
      return state;
    }
  }
};

const report = ({ layer, out, phase }: State, candles: number, message: string) => {
  if (phase === "printing") {
    return layer > 4 ? `RENDERING LAYER ${layer}...` : "ONLINE - RENDERING CAKE.EXE";
  }

  if (out.length === 0) {
    return `COMPLETED. ${plain(message)}`.trim();
  }

  return out.length < candles
    ? `${candles - out.length} OF ${candles} CANDLES LIT`
    : "CANDLES OUT. NEXT SHEET LOADING";
};

const holes = `radial-gradient(circle at 50% 50%, transparent 0.62em, #000 0.68em) 0 0 / ${STRIP_EM}em ${ROW_EM * 4}em repeat-y, linear-gradient(#000, #000) 50% 0 / calc(100% - ${STRIP_EM * 2}em + 1px) 100% no-repeat, radial-gradient(circle at 50% 50%, transparent 0.62em, #000 0.68em) 100% 0 / ${STRIP_EM}em ${ROW_EM * 4}em repeat-y`;

const greenBars = `repeating-linear-gradient(#e3f2e6 0 ${ROW_EM * 2}em, transparent ${ROW_EM * 2}em ${ROW_EM * 4}em)`;

const useSize = () => {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ height: 0, width: 0 });

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      if (entry) {
        setSize({ height: entry.contentRect.height, width: entry.contentRect.width });
      }
    });

    if (ref.current) {
      observer.observe(ref.current);
    }

    return () => {
      observer.disconnect();
    };
  }, []);

  return { ref, size };
};

const layout = (width: number, size: { height: number; width: number }) => {
  const tallest = Math.max(1, size.height - PANEL) / (PAGE_ROWS * ROW_EM);
  const room = Math.floor((size.width / tallest - STRIP_EM * 2) / GLYPH_EM) - MARGIN * 2;
  const across = size.width === 0 ? width : Math.min(width, Math.max(NARROWEST, room));
  const span = (across + MARGIN * 2) * GLYPH_EM + STRIP_EM * 2;
  const line = Math.floor(Math.min(tallest, size.width / span) * ROW_EM * 2) / 2;
  const font = Math.max(4, line / ROW_EM);
  const slack = size.height - PANEL - PAGE_ROWS * ROW_EM * font;

  return {
    across,
    font,
    lift: slack > PANEL ? Math.round(slack / 2) : 0,
    span: span * font,
  };
};

export const AsciiCake = ({
  autoBlow = 0,
  candles = 3,
  className,
  desk = "#ededeb",
  flame = "#000000",
  ink = "#000000",
  message = "Happy birthday",
  microphone = false,
  name = "Maya",
  paper = "#ffffff",
  resistance = 1,
  speed = 1500,
  stock = "plain",
  style,
  width = 110,
  ...props
}: AsciiCakeProps & Omit<ComponentProps<"div">, keyof AsciiCakeProps | "children" | "ref">) => {
  const reduced = useReducedMotion();
  const { ref: rootRef, size } = useSize();
  const [state, dispatch] = useReducer(reduce, start);
  const { across, font, lift, span } = layout(width, size);
  const count = Math.min(10, Math.max(1, Math.round(candles)));

  const cake = useMemo(
    () => buildCake({ candles: count, message, name, width: across }),
    [across, count, message, name],
  );

  const settings: PrinterSettings = { autoBlow, reduced, resistance, speed };
  const settingsRef = useRef(settings);
  const cakeRef = useRef(cake);
  const printerRef = useRef<Printer>(null);
  const paperRef = useRef<HTMLDivElement>(null);
  const inkRef = useRef<HTMLPreElement>(null);
  const flamesRef = useRef<HTMLPreElement>(null);
  const lastInkRef = useRef<HTMLPreElement>(null);
  const lastFlamesRef = useRef<HTMLPreElement>(null);
  const headRef = useRef<HTMLSpanElement>(null);
  const carriageRef = useRef<HTMLSpanElement>(null);

  const onBreath = useCallback((strength: number, seconds: number) => {
    printerRef.current?.breathe(strength, seconds);
  }, []);

  const ready = size.width > 0;

  useEffect(() => {
    settingsRef.current = settings;
  });

  useEffect(() => {
    cakeRef.current = cake;
    printerRef.current?.setCake(cake);
  }, [cake]);

  useEffect(() => {
    const parts = {
      carriage: carriageRef.current,
      flames: flamesRef.current,
      head: headRef.current,
      ink: inkRef.current,
      lastFlames: lastFlamesRef.current,
      lastInk: lastInkRef.current,
      paper: paperRef.current,
    };

    const { carriage, flames, head, ink: inked, lastFlames, lastInk, paper: roll } = parts;

    const root = rootRef.current;

    if (
      !ready ||
      !root ||
      !carriage ||
      !flames ||
      !head ||
      !inked ||
      !lastFlames ||
      !lastInk ||
      !roll
    ) {
      return noop;
    }

    const nodes: PrinterNodes = {
      carriage,
      flames,
      head,
      ink: inked,
      lastFlames,
      lastInk,
      paper: roll,
    };

    const printer = createPrinter(nodes, () => settingsRef.current, dispatch, cakeRef.current);
    printerRef.current = printer;
    printer.start();

    let trail: { at: number; x: number; y: number } | null = null;

    const sweep = (event: PointerEvent) => {
      const area = inked.getBoundingClientRect();
      const before = trail;
      const now = { at: event.timeStamp, x: event.clientX, y: event.clientY };
      trail = now;
      printer.touch();

      if (!before || now.at - before.at > 160) {
        return;
      }

      const place = (point: { x: number; y: number }) => ({
        column: ((point.x - area.left) / area.width) * cakeRef.current.columns,
        row: ((point.y - area.top) / area.height) * PAGE_ROWS,
      });

      printer.gust(place(before), place(now), (now.at - before.at) / 1000);
    };

    const lose = () => {
      trail = null;
    };

    root.addEventListener("pointermove", sweep);
    root.addEventListener("pointerleave", lose);
    root.addEventListener("keydown", printer.touch);

    return () => {
      root.removeEventListener("pointermove", sweep);
      root.removeEventListener("pointerleave", lose);
      root.removeEventListener("keydown", printer.touch);
      printer.stop();
      printerRef.current = null;
    };
  }, [ready, rootRef]);

  const printed = state.phase === "printed";
  const reach = Math.min(9, Math.max(5, cake.spacing));

  return (
    <div
      {...props}
      ref={rootRef}
      data-slot="ascii-cake"
      data-phase={state.phase}
      className={cn("@container relative h-full w-full touch-pan-y overflow-hidden", className)}
      style={{ background: desk, fontFamily: FONT, ...style }}
    >
      <div className={cn("absolute inset-0 overflow-hidden", !ready && "invisible")}>
        <div
          className="absolute top-0 left-1/2 -translate-x-1/2"
          style={{
            ...pageLength,
            bottom: PANEL + lift,
            fontSize: font,
            width: `calc(${cake.columns}ch + ${STRIP_EM * 2}em)`,
          }}
        >
          <div ref={paperRef} data-slot="ascii-cake-paper" className="absolute inset-x-0 top-full">
            <div
              className="absolute inset-x-0 -top-(--page) h-[calc(var(--page)*4)]"
              style={{ background: paper, mask: holes }}
            >
              <div
                className="absolute inset-y-0"
                style={{
                  backgroundImage: stock === "green-bar" ? greenBars : undefined,
                  insetInline: `${STRIP_EM}em`,
                }}
              />
              <div className="absolute inset-0 bg-[repeating-linear-gradient(transparent_0_calc(var(--page)-1px),#0003_calc(var(--page)-1px)_var(--page))] [mask:repeating-linear-gradient(90deg,#000_0_4px,transparent_4px_7px)]" />
              <div
                className="absolute inset-y-0 border-x border-dashed border-black/20"
                style={{ insetInline: `${STRIP_EM}em` }}
              />
            </div>
            <div
              className="absolute top-0"
              style={{ color: ink, left: `${STRIP_EM}em`, width: `${cake.columns}ch` }}
            >
              <p className="sr-only">{`Birthday cake${name === "" ? "" : ` for ${name}`}, printed in characters. ${message}`}</p>
              <CakePage page="last" flame={flame} flamesRef={lastFlamesRef} inkRef={lastInkRef} />
              <CakePage page="current" flame={flame} flamesRef={flamesRef} inkRef={inkRef} />
              {cake.candles.map((column, index) => (
                <Toggle
                  key={column}
                  aria-disabled={!printed}
                  aria-label={`Candle ${index + 1} of ${count}`}
                  data-slot="ascii-cake-candle"
                  pressed={!state.out.includes(index)}
                  onPressedChange={(lit) => {
                    printerRef.current?.touch();
                    printerRef.current?.setCandle(index, lit);
                  }}
                  className="absolute cursor-pointer rounded-[2px] outline-0 focus-visible:outline-2 focus-visible:outline-black"
                  style={{
                    height: `${11.6 * ROW_EM}em`,
                    left: `${column + 0.5 - reach / 2}ch`,
                    top: `${(PAGE_ROWS + FLAME_ROW - 0.6) * ROW_EM}em`,
                    width: `${reach}ch`,
                  }}
                />
              ))}
            </div>
          </div>
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 bottom-0 h-[5em] bg-linear-to-t from-black/8 to-transparent"
          />
          <span
            ref={headRef}
            aria-hidden
            className={cn(
              "pointer-events-none absolute bottom-0 h-[1.1em] w-[1ch]",
              printed &&
                "animate-[ascii-cake-blink_1s_step-end_infinite] motion-reduce:animate-none",
            )}
            style={{ background: ink, left: `${STRIP_EM}em` }}
          />
        </div>
      </div>
      <PrinterPanel
        busy={!printed}
        microphone={microphone}
        status={report(state, count, message)}
        desk={desk}
        lift={lift}
        width={span + 48}
        onBreath={onBreath}
        onFeed={() => {
          printerRef.current?.nextSheet();
        }}
        carriage={
          <div
            aria-hidden
            className={cn("absolute top-0", !ready && "invisible")}
            style={{ fontSize: font, left: `calc(${STRIP_EM}em + 24px)` }}
          >
            <span
              ref={carriageRef}
              className="absolute top-0 -left-[2.5ch] h-[5px] w-[6ch] bg-black"
            />
          </div>
        }
      />
      <style href="ascii-cake" precedence="default">
        {"@keyframes ascii-cake-blink{50%{opacity:0}}"}
      </style>
    </div>
  );
};
