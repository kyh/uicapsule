"use client";

import type { ComponentProps, CSSProperties } from "react";
import { useCallback, useEffect, useLayoutEffect, useMemo, useReducer, useRef } from "react";
import { Button } from "@base-ui/react/button";
import { Toggle } from "@base-ui/react/toggle";
import { ToggleGroup } from "@base-ui/react/toggle-group";
import { cn } from "cn";
import { useReducedMotion } from "motion/react";

import type { Legend, Motif, Pattern, Point, StitchMethod } from "./pattern";
import { FLORAL_PATTERN, countStitches, fitLayout } from "./pattern";
import type { Placement, StitchEngine, StitchSettings } from "./stitch-engine";
import { createStitchEngine } from "./stitch-engine";
import { isDark } from "./thread-art";

export { FLORAL_PATTERN } from "./pattern";

export type { Layout, Legend, Motif, Pattern, Point, StitchMethod, Thread } from "./pattern";

const IDLE_MS = 4500;
const ISOLATE_MS = 1700;
const REST_MS = 900;
const LEADING_MS = 700;

interface SamplerState {
  focused: string | null;
  hovered: string | null;
  isEngaged: boolean;
  pinned: string | null;
  placement: Placement | null;
  toured: string | null;
}

type SamplerAction =
  | { type: "focus" | "hover" | "pin" | "tour"; thread: string | null }
  | { type: "engage"; isEngaged: boolean }
  | { type: "place"; placement: Placement };

const INITIAL: SamplerState = {
  focused: null,
  hovered: null,
  isEngaged: false,
  pinned: null,
  placement: null,
  toured: null,
};

const reduce = (state: SamplerState, action: SamplerAction) => {
  switch (action.type) {
    case "engage": {
      return state.isEngaged === action.isEngaged
        ? state
        : { ...state, isEngaged: action.isEngaged, toured: null };
    }

    case "focus": {
      return { ...state, focused: action.thread };
    }

    case "hover": {
      return { ...state, hovered: action.thread };
    }

    case "pin": {
      return { ...state, pinned: action.thread };
    }

    case "place": {
      return { ...state, placement: action.placement };
    }

    case "tour": {
      return { ...state, toured: action.thread };
    }

    default: {
      return state;
    }
  }
};

const measure = (element: HTMLElement, layouts: Pattern["layouts"]) => {
  const { clientHeight: height, clientWidth: width } = element;
  const layout = width > 0 && height > 0 ? fitLayout(layouts, width, height) : undefined;

  if (!layout) {
    return null;
  }

  const cell = Math.min(width / layout.columns, height / layout.rows);

  return {
    cell,
    height,
    layout,
    origin: { x: (width - layout.columns * cell) / 2, y: (height - layout.rows * cell) / 2 },
    ratio: Math.min(3, window.devicePixelRatio || 1),
    width,
  };
};

const cellAt = ({ cell, origin }: Placement, point: Point) => ({
  left: origin.x + point.x * cell,
  top: origin.y + point.y * cell,
});

const marks = (count: number) =>
  Array.from({ length: Math.ceil(count / 20) }, (_, index) => index * 20 + 10).filter(
    (mark) => mark < count - 3,
  );

const Rules = ({ placement }: { placement: Placement }) => {
  const { cell, layout, origin } = placement;

  return (
    <div
      aria-hidden
      data-slot="cross-stitch-floral-rules"
      className="pointer-events-none absolute inset-0 text-[length:var(--rule-size)] leading-none tabular-nums opacity-55"
    >
      {marks(layout.columns).map((mark) => (
        <span
          key={mark}
          className="absolute top-1 -translate-x-1/2 bg-(--cloth) px-0.5"
          style={{ left: origin.x + mark * cell }}
        >
          {mark}
        </span>
      ))}
      {marks(layout.rows).map((mark) => (
        <span
          key={mark}
          className="absolute left-1 -translate-y-1/2 bg-(--cloth) py-0.5"
          style={{ top: origin.y + mark * cell }}
        >
          {mark}
        </span>
      ))}
    </div>
  );
};

interface MotifButtonProps {
  motif: Motif;
  placement: Placement;
  onPress: () => void;
}

const MotifButton = ({ motif, placement, onPress }: MotifButtonProps) => {
  const at = placement.layout.motifs[motif.id];

  if (!at) {
    return null;
  }

  const columns = Math.max(0, ...motif.chart.map((line) => line.length));

  return (
    <Button
      data-slot="cross-stitch-floral-motif"
      aria-label={`Unpick and restitch the ${motif.name}`}
      className="absolute cursor-[inherit] touch-manipulation rounded-[3px] outline-0 outline-offset-0 outline-(--ink) transition-[outline-color] duration-150 outline-dashed hover:outline-[1.5px] hover:outline-(--ink)/35 focus-visible:outline-2 focus-visible:outline-(--ink) motion-reduce:transition-none"
      style={{
        ...cellAt(placement, { x: at.x - 1.5, y: at.y - 1.5 }),
        height: (motif.chart.length + 3) * placement.cell,
        width: (columns + 3) * placement.cell,
      }}
      onClick={onPress}
    />
  );
};

interface ThreadLegendProps {
  counts: ReadonlyMap<string, number>;
  isolated: string | null;
  legend: Legend;
  onFocusThread: (thread: string | null) => void;
  onHoverThread: (thread: string | null) => void;
  onPin: (thread: string | null) => void;
  pinned: string | null;
  placement: Placement;
  threads: Pattern["threads"];
}

const ThreadLegend = ({
  counts,
  isolated,
  legend,
  onFocusThread,
  onHoverThread,
  onPin,
  pinned,
  placement,
  threads,
}: ThreadLegendProps) => {
  const at = placement.layout.legends[legend.id];

  if (!at) {
    return null;
  }

  return (
    <ToggleGroup
      data-slot="cross-stitch-floral-legend"
      aria-label={legend.name}
      className="absolute grid grid-cols-2 gap-x-[0.2em] rounded-[3px] bg-(--cloth)/85 p-[0.2em] text-[length:var(--code-size)] pointer-coarse:gap-x-[0.8em]"
      style={cellAt(placement, at)}
      value={pinned === null ? [] : [pinned]}
      onValueChange={(value) => {
        onPin(value.find((thread) => thread !== pinned) ?? null);
      }}
    >
      {legend.threads.map((key) => {
        const thread = threads[key];

        return thread ? (
          <Toggle
            key={key}
            value={key}
            data-slot="cross-stitch-floral-thread"
            data-thread-key={key}
            data-isolated={isolated === key || undefined}
            aria-label={`${thread.name}, thread ${thread.code}, ${counts.get(key) ?? 0} stitches`}
            className={cn(
              "flex cursor-[inherit] touch-manipulation items-center gap-[0.65em] rounded-[2px] px-[0.4em] py-[0.38em] leading-none font-bold tracking-[0.06em] outline-0 transition-[opacity,background-color] duration-200 focus-visible:outline-2 focus-visible:outline-(--ink) data-pressed:bg-(--ink)/12 motion-reduce:transition-none pointer-coarse:py-[0.7em]",
              isolated !== null && isolated !== key && "opacity-40",
            )}
            onBlur={() => {
              onFocusThread(null);
            }}
            onFocus={(event) => {
              onFocusThread(event.currentTarget.matches(":focus-visible") ? key : null);
            }}
            onPointerEnter={(event) => {
              if (event.pointerType !== "touch") {
                onHoverThread(key);
              }
            }}
            onPointerLeave={() => {
              onHoverThread(null);
            }}
          >
            <svg aria-hidden viewBox="0 0 10 10" className="size-[1.25em] shrink-0">
              <rect width="10" height="10" fill={thread.color} />
              <path
                d="M2.2 7.8 7.8 2.2M2.2 2.2l5.6 5.6"
                fill="none"
                stroke={isDark(thread.color) ? "#fff" : "#000"}
                strokeLinecap="round"
                strokeOpacity={isDark(thread.color) ? 0.5 : 0.3}
                strokeWidth="1.3"
              />
            </svg>
            {thread.code}
          </Toggle>
        ) : null;
      })}
    </ToggleGroup>
  );
};

const useSewingTour = (
  engine: { readonly current: StitchEngine | null },
  root: { readonly current: HTMLElement | null },
  options: { isRunning: boolean; onTour: (thread: string | null) => void; pattern: Pattern },
) => {
  const { isRunning, onTour, pattern } = options;

  useEffect(() => {
    let timer = 0;
    let isStopped = false;

    const wait = (ms: number, then: () => void) => {
      timer = window.setTimeout(then, ms);
    };

    const showThread = (index: number, then: () => void) => {
      const legend = pattern.legends[index % pattern.legends.length];
      const lap = Math.floor(index / pattern.legends.length);
      const key = legend?.threads[(lap + 2) % legend.threads.length];
      const box = root.current?.getBoundingClientRect();

      const swatch = root.current
        ?.querySelector(`[data-thread-key="${key ?? ""}"]`)
        ?.getBoundingClientRect();

      if (key === undefined || !(box && swatch)) {
        wait(REST_MS, then);

        return;
      }

      engine.current?.visit({
        x: swatch.left - box.left + swatch.height / 2,
        y: swatch.top - box.top + swatch.height / 2,
      });
      wait(REST_MS / 2, () => {
        onTour(key);
        wait(ISOLATE_MS, () => {
          onTour(null);
          engine.current?.visit(null);
          wait(REST_MS / 2, then);
        });
      });
    };

    const beat = (index: number) => {
      const motif = pattern.motifs[index % pattern.motifs.length];

      if (!motif || isStopped) {
        return;
      }

      engine.current?.restitch(motif.id, () => {
        if (!isStopped) {
          wait(REST_MS, () => {
            showThread(index, () => {
              beat(index + 1);
            });
          });
        }
      });
    };

    if (isRunning) {
      wait(LEADING_MS, () => {
        beat(0);
      });
    } else {
      engine.current?.visit(null);
    }

    return () => {
      isStopped = true;
      window.clearTimeout(timer);
      onTour(null);
    };
  }, [engine, isRunning, onTour, pattern, root]);
};

type Sewing = Partial<Omit<StitchSettings, "still">>;

const useStitchEngine = (
  pattern: Pattern,
  {
    cloth = "#f3efe9",
    grid = true,
    guide = true,
    method = "rows",
    needle = true,
    pace = 120,
    sheen = 0.7,
    strands = 2,
    thickness = 0.44,
  }: Sewing,
) => {
  const still = useReducedMotion() ?? false;
  const clothCanvas = useRef<HTMLCanvasElement>(null);
  const workCanvas = useRef<HTMLCanvasElement>(null);
  const engine = useRef<StitchEngine | null>(null);

  useLayoutEffect(() => {
    const created =
      clothCanvas.current && workCanvas.current
        ? createStitchEngine(clothCanvas.current, workCanvas.current)
        : null;

    engine.current = created;

    return () => {
      created?.destroy();
    };
  }, []);

  useLayoutEffect(() => {
    engine.current?.configure(pattern, {
      cloth,
      grid,
      guide,
      method,
      needle,
      pace,
      sheen,
      still,
      strands,
      thickness,
    });
  }, [cloth, grid, guide, method, needle, pace, pattern, sheen, still, strands, thickness]);

  return { cloth, clothCanvas, engine, hasNeedle: needle && !still, isStill: still, workCanvas };
};

const useSampler = (
  engine: { readonly current: StitchEngine | null },
  root: { readonly current: HTMLElement | null },
  layouts: Pattern["layouts"],
) => {
  const [state, dispatch] = useReducer(reduce, INITIAL);
  const isolated = state.hovered ?? state.focused ?? state.pinned ?? state.toured;

  useLayoutEffect(() => {
    const element = root.current;

    const place = () => {
      const next = element && measure(element, layouts);

      if (next) {
        engine.current?.resize(next);
        dispatch({ placement: next, type: "place" });
      }
    };

    const observer = new ResizeObserver(place);

    if (element) {
      observer.observe(element);
    }

    place();

    return () => {
      observer.disconnect();
    };
  }, [engine, layouts, root]);

  useEffect(() => {
    engine.current?.isolate(isolated);
  }, [engine, isolated]);

  useEffect(() => {
    const element = root.current;
    const listeners = new AbortController();
    const options = { passive: true, signal: listeners.signal };
    let idle = 0;

    const engage = () => {
      dispatch({ isEngaged: true, type: "engage" });
      window.clearTimeout(idle);
      idle = window.setTimeout(() => {
        dispatch({ isEngaged: false, type: "engage" });
      }, IDLE_MS);
    };

    const holdNeedle = (event: PointerEvent) => {
      const box = element?.getBoundingClientRect();
      engage();

      if (box) {
        engine.current?.point({ x: event.clientX - box.left, y: event.clientY - box.top });
      }
    };

    const dropNeedle = () => {
      engine.current?.point(null);
    };

    element?.addEventListener("focusin", engage, options);
    element?.addEventListener("keydown", engage, options);
    element?.addEventListener("pointerdown", holdNeedle, options);
    element?.addEventListener("pointermove", holdNeedle, options);
    element?.addEventListener("pointerleave", dropNeedle, options);
    element?.addEventListener("pointercancel", dropNeedle, options);

    return () => {
      listeners.abort();
      window.clearTimeout(idle);
    };
  }, [engine, root]);

  return { dispatch, isolated, state };
};

const sheetStyle = (cloth: string, ink: string, cell: number) => {
  const style: CSSProperties & Record<`--${string}`, string> = {
    "--cloth": cloth,
    "--code-size": `${Math.min(15, Math.max(10, cell * 1.05))}px`,
    "--ink": ink,
    "--rule-size": `${Math.min(12, Math.max(8, cell))}px`,
  };

  return style;
};

export interface CrossStitchFloralProps {
  /** Threads, charts, legends and layouts. Defaults to the floral sheet. */
  pattern?: Pattern;
  /** Printed in the bottom corner. */
  title?: string;
  /** Cloth colour, as hex. */
  cloth?: string;
  /** Ink for the printed type, as hex. */
  ink?: string;
  /** Prints the pattern faintly under the thread. */
  guide?: boolean;
  /** Rules a heavier line every ten stitches. */
  grid?: boolean;
  /** Sew a row of half stitches and cross it on the way back, or finish each cross in turn. */
  method?: StitchMethod;
  /** Crosses per second. */
  pace?: number;
  /** Strands of floss in the needle. */
  strands?: number;
  /** Width of a leg as a fraction of a stitch. */
  thickness?: number;
  /** How strongly the floss catches the light, from 0 to 1. */
  sheen?: number;
  /** Draws the needle in place of the pointer. */
  needle?: boolean;
  /** Shows the thread legends. */
  legend?: boolean;
  /** Works through the sheet by itself until someone touches it. */
  autoPlay?: boolean;
  /** Called with the motif's id when it is pressed. */
  onRestitch?: (motif: string) => void;
}

export const CrossStitchFloral = ({
  pattern = FLORAL_PATTERN,
  title = "73 BOTANICA // FLORA INDEX",
  ink = "#5c5248",
  legend = true,
  autoPlay = false,
  cloth,
  guide,
  grid,
  method,
  pace,
  strands,
  thickness,
  sheen,
  needle,
  onRestitch,
  className,
  style,
  children,
  ...props
}: CrossStitchFloralProps & Omit<ComponentProps<"div">, keyof CrossStitchFloralProps | "ref">) => {
  const root = useRef<HTMLDivElement>(null);

  const sewing = useStitchEngine(pattern, {
    cloth,
    grid,
    guide,
    method,
    needle,
    pace,
    sheen,
    strands,
    thickness,
  });

  const { engine, hasNeedle, isStill } = sewing;
  const { dispatch, isolated, state } = useSampler(engine, root, pattern.layouts);
  const { placement } = state;
  const counts = useMemo(() => countStitches(pattern), [pattern]);

  const setTour = useCallback(
    (thread: string | null) => {
      dispatch({ thread, type: "tour" });
    },
    [dispatch],
  );

  useSewingTour(engine, root, {
    isRunning: autoPlay && !isStill && !state.isEngaged && placement !== null,
    onTour: setTour,
    pattern,
  });

  return (
    <div
      data-slot="cross-stitch-floral"
      className={cn(
        "relative size-full overflow-hidden bg-(--cloth) font-mono text-(--ink) select-none",
        hasNeedle ? "cursor-default pointer-fine:cursor-none" : "cursor-pointer",
        className,
      )}
      style={{ ...sheetStyle(sewing.cloth, ink, placement?.cell ?? 10), ...style }}
      {...props}
      ref={root}
    >
      <canvas ref={sewing.clothCanvas} aria-hidden className="absolute inset-0 size-full" />
      {placement && (
        <>
          <Rules placement={placement} />
          {pattern.motifs.map((motif) => (
            <MotifButton
              key={motif.id}
              motif={motif}
              placement={placement}
              onPress={() => {
                engine.current?.restitch(motif.id);
                onRestitch?.(motif.id);
              }}
            />
          ))}
        </>
      )}
      {placement &&
        legend &&
        pattern.legends.map((entry) => (
          <ThreadLegend
            key={entry.id}
            counts={counts}
            isolated={isolated}
            legend={entry}
            pinned={state.pinned}
            placement={placement}
            threads={pattern.threads}
            onFocusThread={(thread) => {
              dispatch({ thread, type: "focus" });
            }}
            onHoverThread={(thread) => {
              dispatch({ thread, type: "hover" });
            }}
            onPin={(thread) => {
              dispatch({ thread, type: "pin" });
            }}
          />
        ))}
      {title !== "" && (
        <div
          data-slot="cross-stitch-floral-title"
          className="absolute bottom-[1.2em] left-[2em] max-w-[calc(100%-4em)] truncate bg-(--cloth) px-[0.4em] text-[length:var(--code-size)] leading-[1.6] font-bold tracking-[0.1em]"
        >
          {title}
        </div>
      )}
      <canvas
        ref={sewing.workCanvas}
        aria-hidden
        className="pointer-events-none absolute inset-0 size-full"
      />
      {children}
    </div>
  );
};
