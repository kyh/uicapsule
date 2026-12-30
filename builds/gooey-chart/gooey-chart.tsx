"use client";

import { createContext, use, useEffect, useId, useMemo, useReducer, useRef } from "react";
import type { ComponentProps, CSSProperties, PointerEvent } from "react";
import { Toggle } from "@base-ui/react/toggle";
import { ToggleGroup } from "@base-ui/react/toggle-group";
import { cn } from "cn";
import { motion, useMotionValue, useReducedMotion, useSpring, useTransform } from "motion/react";
import { createGooEngine } from "./goo-engine";
import type { GooEngine, GooSettings } from "./goo-engine";

export interface GooeyChartItem {
  id: string;
  label: string;
  value: number;
  /** Hex color of the blob and its swatch. */
  color: string;
}

export interface GooeyChartProps {
  items?: GooeyChartItem[];
  /** Printed straight after every value. */
  unit?: string;
  /** How far apart two blobs still melt together. */
  viscosity?: number;
  /** Length a strand reaches before it tears. */
  stretch?: number;
  /** Gap between an isolated blob and the rest of the mass. */
  pull?: number;
  /** How much an isolated blob grows. */
  swell?: number;
  /** Speed of the idle wander. */
  drift?: number;
  gloss?: number;
  glow?: number;
  /** Isolates and tugs blobs by itself until someone takes over. */
  autoPlay?: boolean;
  /** Runs after each full lap of the auto tour. */
  onAutoPlayLap?: () => void;
}

const DEFAULT_ITEMS: GooeyChartItem[] = [
  { color: "#ff3366", id: "core", label: "Core Cognitive", value: 42 },
  { color: "#00e5ff", id: "buffer", label: "Sensory Buffer", value: 28 },
  { color: "#ff8800", id: "uplink", label: "Neural Uplink", value: 18 },
  { color: "#b2ff05", id: "noise", label: "Latent Noise", value: 12 },
];

const MONO = "font-[JetBrains_Mono,SF_Mono,ui-monospace,Consolas,monospace]";
const TINY = cn(MONO, "text-[9px] leading-3 tracking-[0.15em] text-[#808080] uppercase");

interface Selection {
  held: string | null;
  hovered: string | null;
  focused: string | null;
  pinned: string | null;
  toured: string | null;
}

const NOTHING: Selection = {
  focused: null,
  held: null,
  hovered: null,
  pinned: null,
  toured: null,
};

const select = (state: Selection, change: Partial<Selection>) => ({ ...state, ...change });

interface ChartContextValue {
  items: GooeyChartItem[];
  unit: string;
  titleId: string;
  settings: GooSettings;
  selection: Selection;
  activeId: string | null;
  change: (change: Partial<Selection>) => void;
  onLap: () => void;
}

const ChartContext = createContext<ChartContextValue | null>(null);

const useChart = () => {
  const value = use(ChartContext);

  if (value === null) {
    throw new Error("GooeyChart parts must be rendered inside <GooeyChart>");
  }

  return value;
};

export const GooeyChart = ({
  items = DEFAULT_ITEMS,
  unit = "TB",
  viscosity = 0.15,
  stretch = 0.4,
  pull = 0.3,
  swell = 0.16,
  drift = 1,
  gloss = 1,
  glow = 1,
  autoPlay = true,
  onAutoPlayLap,
  className,
  children,
  ...props
}: GooeyChartProps & Omit<ComponentProps<"div">, keyof GooeyChartProps>) => {
  const calm = useReducedMotion() === true;
  const titleId = useId();
  const [selection, change] = useReducer(select, NOTHING);
  const { held, hovered, focused, pinned, toured } = selection;
  const activeId = held ?? hovered ?? focused ?? pinned ?? toured;

  const settings = useMemo(
    () => ({ autoPlay, calm, drift, gloss, glow, pull, stretch, swell, viscosity }),
    [autoPlay, calm, drift, gloss, glow, pull, stretch, swell, viscosity],
  );

  const value = useMemo(
    () => ({
      activeId,
      change,
      items,
      onLap: () => onAutoPlayLap?.(),
      selection,
      settings,
      titleId,
      unit,
    }),
    [activeId, items, onAutoPlayLap, selection, settings, titleId, unit],
  );

  return (
    <ChartContext value={value}>
      <div
        data-slot="gooey-chart"
        className={cn(
          "relative flex w-[420px] max-w-full flex-col rounded-[4px] border border-white/8 bg-[#0a0a0c]/80 font-[Inter,ui-sans-serif,system-ui,sans-serif] text-white antialiased shadow-[0_30px_60px_rgb(0_0_0/0.6),inset_0_1px_0_rgb(255_255_255/0.1)]",
          className,
        )}
        {...props}
      >
        <span
          aria-hidden
          className="pointer-events-none absolute -top-px -left-px size-2 border-t border-l border-white/30"
        />
        <span
          aria-hidden
          className="pointer-events-none absolute -right-px -bottom-px size-2 border-r border-b border-white/30"
        />
        {children ?? (
          <>
            <GooeyChartHeader />
            <GooeyChartStage />
            <GooeyChartLegend />
          </>
        )}
      </div>
    </ChartContext>
  );
};

interface HeaderProps {
  eyebrow?: string;
  title?: string;
  status?: string;
}

export const GooeyChartHeader = ({
  eyebrow = "SYS.ALLOCATION.NODE",
  title = "Viscous Mass Index",
  status = "FLUID DYNAMICS_LIVE",
  className,
  ...props
}: HeaderProps & Omit<ComponentProps<"div">, keyof HeaderProps>) => {
  const { titleId } = useChart();

  return (
    <div
      data-slot="gooey-chart-header"
      className={cn(
        "flex items-end justify-between gap-4 border-b border-white/8 px-5 py-4",
        className,
      )}
      {...props}
    >
      <div className="flex min-w-0 flex-col gap-1">
        <span className={cn(TINY, "truncate")}>{eyebrow}</span>
        <h3
          id={titleId}
          className="truncate text-sm leading-[17px] font-semibold tracking-[0.02em]"
        >
          {title}
        </h3>
      </div>
      {status === "" ? null : (
        <span className={cn(TINY, "flex shrink-0 items-center gap-1.5")}>
          {status}
          <span
            aria-hidden
            className="size-1.5 animate-pulse rounded-full bg-[#b2ff05] shadow-[0_0_8px_#b2ff05] motion-reduce:animate-none"
          />
        </span>
      )}
    </div>
  );
};

const locate = (target: { clientX: number; clientY: number }, stage: HTMLElement) => {
  const box = stage.getBoundingClientRect();
  const half = box.height / 2;

  return {
    x: (target.clientX - box.left - box.width / 2) / half,
    y: (box.top + half - target.clientY) / half,
  };
};

export const GooeyChartStage = ({ className, ...props }: ComponentProps<"div">) => {
  const { activeId, change, items, onLap, selection, settings } = useChart();
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<GooEngine>(null);
  const latest = useRef({ items, onLap, settings });
  const sightX = useMotionValue(0);
  const sightY = useMotionValue(0);
  const sightScale = useSpring(1, { bounce: 0.35, visualDuration: 0.3 });
  const { focused, held, hovered, pinned } = selection;
  const wanted = hovered ?? focused ?? pinned;

  useEffect(() => {
    latest.current = { items, onLap, settings };
  });

  useEffect(() => {
    const canvas = canvasRef.current;

    if (canvas === null) {
      return () => null;
    }

    const engine = createGooEngine(canvas, latest.current.settings, {
      onLap: () => {
        latest.current.onLap();
      },
      onSight: (x, y, locked) => {
        sightX.set(x);
        sightY.set(y);
        sightScale.set(locked ? 1.6 : 1);
      },
      onTour: (id) => {
        change({ toured: id });
      },
    });

    engineRef.current = engine;
    engine.pour(latest.current.items);

    return () => {
      engineRef.current = null;
      engine.dispose();
    };
  }, [change, sightScale, sightX, sightY]);

  useEffect(() => {
    engineRef.current?.configure(settings);
  }, [settings]);
  useEffect(() => {
    engineRef.current?.pour(items);
  }, [items]);
  useEffect(() => {
    engineRef.current?.isolate(wanted);
  }, [wanted]);

  useEffect(() => {
    const stage = stageRef.current;

    if (stage === null) {
      return () => null;
    }

    const keepTouch = (event: TouchEvent) => {
      const touch = event.touches.item(0);

      const id = touch ? engineRef.current?.hit(locate(touch, stage)) : null;

      if (id !== null && id !== undefined) {
        event.preventDefault();
      }
    };

    stage.addEventListener("touchstart", keepTouch, { passive: false });

    return () => {
      stage.removeEventListener("touchstart", keepTouch);
    };
  }, []);

  const release = () => {
    if (held !== null) {
      engineRef.current?.release();
      change({ held: null });
    }
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    const point = locate(event, event.currentTarget);
    const id = engineRef.current?.hit(point) ?? null;

    if (id !== null && event.button === 0) {
      event.currentTarget.setPointerCapture(event.pointerId);
      engineRef.current?.grab(id, point);
      change({ held: id });
    }
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const point = locate(event, event.currentTarget);

    if (held !== null) {
      engineRef.current?.drag(point);
    } else if (event.pointerType !== "touch") {
      event.currentTarget.dataset.grabbable = String(engineRef.current?.hit(point) !== null);
    }
  };

  return (
    <div
      ref={stageRef}
      aria-hidden
      data-slot="gooey-chart-stage"
      data-dragging={held === null ? undefined : ""}
      className={cn(
        "relative h-80 w-full cursor-crosshair overflow-hidden bg-black select-none data-dragging:cursor-grabbing! data-[grabbable=true]:cursor-grab",
        className,
      )}
      {...props}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={release}
      onPointerCancel={release}
      onLostPointerCapture={release}
    >
      <canvas ref={canvasRef} className="absolute inset-0 size-full" />
      <div className="pointer-events-none absolute inset-2.5 overflow-hidden border border-white/5">
        <motion.span
          className="absolute inset-x-0 top-1/2 h-px bg-white/10"
          style={{ y: sightY }}
        />
        <motion.span
          className="absolute inset-y-0 left-1/2 w-px bg-white/10"
          style={{ x: sightX }}
        />
        <motion.span
          className={cn(
            "absolute top-1/2 left-1/2 -mt-1.5 -ml-1.5 size-3 rounded-full border transition-colors duration-300",
            activeId === null ? "border-white/30" : "border-white/70",
          )}
          style={{ scale: sightScale, x: sightX, y: sightY }}
        />
      </div>
    </div>
  );
};

const decimalsOf = (value: number) => (String(value).split(".")[1] ?? "").length;

interface FigureProps {
  value: number;
  unit: string;
  decimals?: number;
}

const Figure = ({ value, unit, decimals = decimalsOf(value) }: FigureProps) => {
  const live = useSpring(value, { bounce: 0, visualDuration: 0.55 });
  const text = useTransform(live, (current) => `${current.toFixed(decimals)}${unit}`);
  const calm = useReducedMotion() === true;

  useEffect(() => {
    if (calm) {
      live.jump(value);
    } else {
      live.set(value);
    }
  }, [calm, live, value]);

  return <motion.span>{text}</motion.span>;
};

interface LegendProps {
  labelHeading?: string;
  valueHeading?: string;
  shareHeading?: string;
}

export const GooeyChartLegend = ({
  labelHeading = "Name",
  valueHeading = "Amount",
  shareHeading = "Share",
  className,
  ...props
}: LegendProps & Omit<ComponentProps<"table">, keyof LegendProps>) => {
  const { change, items, selection, titleId } = useChart();

  return (
    <ToggleGroup
      data-slot="gooey-chart-legend"
      aria-labelledby={titleId}
      orientation="vertical"
      value={selection.pinned === null ? [] : [selection.pinned]}
      onValueChange={(value) => {
        change({ pinned: value.at(-1) ?? null });
      }}
    >
      <table
        aria-labelledby={titleId}
        className={cn("w-full table-fixed border-collapse", className)}
        {...props}
      >
        <colgroup>
          <col />
          <col className="w-24" />
          <col className="w-16" />
        </colgroup>
        <thead className="sr-only">
          <tr>
            <th scope="col">{labelHeading}</th>
            <th scope="col">{valueHeading}</th>
            <th scope="col">{shareHeading}</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <GooeyChartRow key={item.id} item={item} />
          ))}
        </tbody>
      </table>
    </ToggleGroup>
  );
};

interface SwatchStyle extends CSSProperties {
  "--blob": string;
}

interface RowProps {
  item: GooeyChartItem;
}

export const GooeyChartRow = ({
  item,
  className,
  ...props
}: RowProps & Omit<ComponentProps<"tr">, keyof RowProps>) => {
  const { activeId, change, items, unit } = useChart();
  const total = items.reduce((sum, { value }) => sum + Math.max(value, 0), 0) || 1;
  const style: SwatchStyle = { "--blob": item.color };

  return (
    <tr
      data-slot="gooey-chart-row"
      data-highlighted={activeId === item.id ? "" : undefined}
      style={style}
      className={cn(
        "group/row relative h-[42px] border-b border-white/8 transition-colors duration-200 last:border-b-0 data-highlighted:bg-white/5",
        className,
      )}
      {...props}
      onPointerEnter={(event) => {
        if (event.pointerType !== "touch") {
          change({ hovered: item.id });
        }
      }}
      onPointerLeave={() => {
        change({ hovered: null });
      }}
    >
      <th scope="row" className="p-0 text-left font-medium">
        <span
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-5 -mt-1.5 size-3 rounded-[2px] bg-(--blob) shadow-[0_0_10px_color-mix(in_srgb,var(--blob)_50%,transparent)] transition-[scale,box-shadow,border-radius] duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] group-data-highlighted/row:scale-125 group-data-highlighted/row:rounded-full group-data-highlighted/row:shadow-[0_0_16px_var(--blob)] motion-reduce:transition-none"
        />
        <Toggle
          value={item.id}
          className="block w-full cursor-pointer truncate pl-11 text-left text-[13px] leading-4 outline-0 after:absolute after:inset-0 focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-white/80"
          onFocus={(event) => {
            if (event.currentTarget.matches(":focus-visible")) {
              change({ focused: item.id });
            }
          }}
          onBlur={() => {
            change({ focused: null });
          }}
        >
          {item.label}
        </Toggle>
      </th>
      <td
        className={cn(
          MONO,
          "truncate p-0 pr-4 text-right text-xs text-[#808080] tabular-nums transition-colors duration-200 group-data-highlighted/row:text-white",
        )}
      >
        <Figure value={item.value} unit={unit} />
      </td>
      <td className={cn(MONO, "p-0 pr-5 text-right text-[13px] font-bold tabular-nums")}>
        <Figure decimals={0} value={(Math.max(item.value, 0) / total) * 100} unit="%" />
      </td>
    </tr>
  );
};
