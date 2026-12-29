"use client";

import { useEffect, useReducer, useRef } from "react";
import type { ComponentProps } from "react";
import { Toggle } from "@base-ui/react/toggle";
import { cn } from "cn";
import { createField } from "./field";
import type { Field, FieldSettings, Plot } from "./field";
import { useReducedMotion } from "./use-reduced-motion";

export interface WireframeZigguratsProps {
  /** Color between the threads. */
  background?: string;
  /** Ziggurats per row. Portrait containers swap it with `rows`. */
  columns?: number;
  /** Keep turning and raising the ziggurats until somebody touches them. */
  drift?: boolean;
  /** Distance between threads in pixels. */
  gap?: number;
  /** Hide the threads that run behind a step. Off draws every thread, as if woven from glass. */
  hidden?: boolean;
  /** Thread color. */
  ink?: string;
  /** Called when a ziggurat is raised into a tower or lowered again. */
  onRaisedChange?: (index: number, raised: boolean) => void;
  /** Height of the steps at rest. */
  relief?: number;
  /** How many times taller a raised tower stands. */
  rise?: number;
  /** Strength of the wave that travels through the threads. */
  ripple?: number;
  /** Rows of ziggurats. */
  rows?: number;
  /** Picks the proportions and bearings. */
  seed?: number;
  /** Footprint, relative to the grid cell. */
  size?: number;
  /** Steps per ziggurat. */
  steps?: number;
  /** How loosely each one follows a drag. 0 turns them together. */
  sway?: number;
  /** Opacity of the vertical threads. */
  weave?: number;
  /** Thread thickness as a share of the gap. */
  weight?: number;
}

const noop = () => null;

interface State {
  plots: Plot[];
  raised: number[];
}

type Action = { index: number; raised: boolean; type: "raise" } | { plots: Plot[]; type: "layout" };

const reduce = (state: State, action: Action) => {
  if (action.type === "layout") {
    return {
      plots: action.plots,
      raised: state.raised.filter((index) => index < action.plots.length),
    };
  }

  const others = state.raised.filter((index) => index !== action.index);

  return { ...state, raised: action.raised ? [...others, action.index] : others };
};

const TURNS = new Map([
  ["ArrowDown", [0, 0.12]],
  ["ArrowLeft", [0.26, 0]],
  ["ArrowRight", [-0.26, 0]],
  ["ArrowUp", [0, -0.12]],
]);

export const WireframeZiggurats = ({
  background = "#000000",
  className,
  columns = 3,
  drift = false,
  gap = 2.5,
  hidden = true,
  ink = "#ffffff",
  onRaisedChange,
  relief = 1,
  rise = 3.2,
  ripple = 0.5,
  rows = 2,
  seed = 7,
  size = 1,
  steps = 6,
  style,
  sway = 1,
  weave = 0.3,
  weight = 0.6,
  ...props
}: WireframeZigguratsProps &
  Omit<ComponentProps<"div">, keyof WireframeZigguratsProps | "children" | "ref">) => {
  const reduced = useReducedMotion();
  const [state, dispatch] = useReducer(reduce, { plots: [], raised: [] });

  const settings: FieldSettings = {
    background,
    drift,
    gap,
    hidden,
    ink,
    reduced,
    relief,
    rise,
    ripple,
    sway,
    weave,
    weight,
  };

  const latestRef = useRef({ onRaisedChange, settings });
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fieldRef = useRef<Field>(null);

  useEffect(() => {
    latestRef.current = { onRaisedChange, settings };
  });

  useEffect(() => {
    const root = rootRef.current;
    const canvas = canvasRef.current;

    if (!root || !canvas) {
      return noop;
    }

    const field = createField(
      canvas,
      () => latestRef.current.settings,
      (index, raised) => {
        dispatch({ index, raised, type: "raise" });
        latestRef.current.onRaisedChange?.(index, raised);
      },
    );

    fieldRef.current = field;
    field.start();

    let press: { at: number; id: number; moved: boolean; x: number; y: number } | null = null;

    const down = (event: PointerEvent) => {
      if (press || event.button !== 0) {
        return;
      }

      press = {
        at: event.timeStamp,
        id: event.pointerId,
        moved: false,
        x: event.clientX,
        y: event.clientY,
      };
    };

    const move = (event: PointerEvent) => {
      if (event.pointerId !== press?.id) {
        return;
      }

      const dx = event.clientX - press.x;
      const dy = event.clientY - press.y;

      if (!press.moved) {
        if (Math.hypot(dx, dy) < 5) {
          return;
        }

        const area = root.getBoundingClientRect();
        root.setPointerCapture(event.pointerId);
        field.grab(event.clientX - area.left, event.clientY - area.top);
      }

      field.drag(dx, dy, (event.timeStamp - press.at) / 1000);

      press = {
        at: event.timeStamp,
        id: event.pointerId,
        moved: true,
        x: event.clientX,
        y: event.clientY,
      };
    };

    const up = (event: PointerEvent) => {
      if (event.pointerId === press?.id) {
        if (press.moved) {
          field.release(event.type === "pointercancel" || event.timeStamp - press.at > 90);
        }

        press = null;
      }
    };

    root.addEventListener("pointerdown", down);
    root.addEventListener("pointermove", move);
    root.addEventListener("pointerup", up);
    root.addEventListener("pointercancel", up);

    return () => {
      field.stop();
      fieldRef.current = null;
      root.removeEventListener("pointerdown", down);
      root.removeEventListener("pointermove", move);
      root.removeEventListener("pointerup", up);
      root.removeEventListener("pointercancel", up);
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;

    const observer = new ResizeObserver(() => {
      const plots = fieldRef.current?.layOut({ columns, rows, seed, size, steps });

      if (plots) {
        dispatch({ plots, type: "layout" });
      }
    });

    if (canvas) {
      observer.observe(canvas);
    }

    return () => {
      observer.disconnect();
    };
  }, [columns, rows, seed, size, steps]);

  return (
    <div
      {...props}
      ref={rootRef}
      data-slot="wireframe-ziggurats"
      className={cn(
        "relative h-full w-full cursor-grab touch-pan-y overflow-hidden select-none active:cursor-grabbing",
        className,
      )}
      style={{ background, ...style }}
    >
      <canvas ref={canvasRef} aria-hidden className="absolute inset-0 size-full" />
      {state.plots.map((plot, index) => (
        <Toggle
          key={`${Math.round(plot.x)}-${Math.round(plot.y)}`}
          aria-label={`Raise ziggurat ${index + 1} of ${state.plots.length}`}
          data-slot="wireframe-ziggurat"
          pressed={state.raised.includes(index)}
          onPressedChange={(raised) => {
            fieldRef.current?.setRaised(index, raised);
          }}
          onPointerEnter={(event) => {
            if (event.pointerType === "mouse") {
              fieldRef.current?.hover(index);
            }
          }}
          onPointerLeave={() => {
            fieldRef.current?.hover(-1);
          }}
          onKeyDown={(event) => {
            const [yaw, pitch] = TURNS.get(event.key) ?? [];

            if (yaw !== undefined && pitch !== undefined) {
              event.preventDefault();
              fieldRef.current?.nudge(yaw, pitch);
            }
          }}
          className="absolute -translate-x-1/2 -translate-y-1/2 cursor-[inherit] rounded-[2px] outline-0 focus-visible:shadow-[0_0_0_6px_#000,0_0_0_8px_#fff] focus-visible:outline-2 focus-visible:outline-white"
          style={{ height: plot.height, left: plot.x, top: plot.y, width: plot.width }}
        />
      ))}
    </div>
  );
};
