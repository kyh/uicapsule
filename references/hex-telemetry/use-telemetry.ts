"use client";

import { useEffect, useEffectEvent, useReducer, useRef, useState } from "react";
import type { KeyboardEvent, PointerEvent } from "react";
import { useAnimationFrame, useInView, useReducedMotion } from "motion/react";

import { clamp, createTelemetryState, isResting, telemetryReducer } from "./telemetry-state";
import type { HoldSource, TelemetryState } from "./telemetry-state";
import { tourOffset } from "./telemetry-tour";
import { createTrainer } from "./trainer";
import type { Hyperparameters, Reading } from "./trainer";

const DEFAULT_PARAMETERS = {
  batch: 64,
  decay: 0.92,
  learningRate: 0.045,
  momentum: 128,
  schedule: "cosine",
} satisfies Hyperparameters;

const WARM_UP = 220;
const MAX_LAG = 600;
const COMPACT_WIDTH = 620;
const COMPACT_ROWS = 8;
const USER_IDLE_S = 5;
const EDGE = 0.035;
const EDGE_SPEED = 45;

const steerTo = (key: string, from: number, state: TelemetryState, page: number) => {
  switch (key) {
    case "ArrowUp":
    case "ArrowLeft": {
      return from - 1;
    }

    case "ArrowDown":
    case "ArrowRight": {
      return from + 1;
    }

    case "PageUp": {
      return from - page;
    }

    case "PageDown": {
      return from + page;
    }

    case "Home": {
      return state.oldest;
    }

    case "End": {
      return state.live;
    }

    default: {
      return null;
    }
  }
};

export interface Geometry {
  compact: boolean;
  curveHeight: number;
  curveLeft: number;
  curveTop: number;
  curveWidth: number;
  registerRight: number;
  registerTop: number;
  rowHeight: number;
}

const FLAT = {
  compact: false,
  curveHeight: 0,
  curveLeft: 0,
  curveTop: 0,
  curveWidth: 0,
  registerRight: 0,
  registerTop: 0,
  rowHeight: 0,
} satisfies Geometry;

export interface TelemetryOptions {
  /** Hyperparameters the run starts with. */
  defaultParameters?: Hyperparameters;
  /** Called with the held step, and with null when the readout goes live again. */
  onHold?: (reading: Reading | null) => void;
  /** Rows in the register. Narrow containers show at most eight. */
  rows?: number;
  /** Seed of the run. Remount to restart from another one. */
  seed?: number;
  /** Steps between two data shards. Each new shard makes the loss jump. */
  shardEvery?: number;
  /** Training steps per second. */
  stepsPerSecond?: number;
  /** While untouched, hold a few rows and scrub now and then. */
  tour?: boolean;
  /** Steps across the curves. */
  window?: number;
}

export const useTelemetry = ({
  defaultParameters = DEFAULT_PARAMETERS,
  onHold,
  rows: wantedRows = 14,
  seed = 7,
  shardEvery = 90,
  stepsPerSecond = 6,
  tour = false,
  window: span = 110,
}: TelemetryOptions) => {
  const [parameters, setParameters] = useState(defaultParameters);
  const [geometry, setGeometry] = useState<Geometry>(FLAT);

  const [state, dispatch] = useReducer(telemetryReducer, null, () => {
    const trainer = createTrainer({ seed, shardEvery });

    for (let step = 0; step < WARM_UP; step += 1) {
      trainer.advance(defaultParameters);
    }

    return createTelemetryState(trainer);
  });

  const { trainer } = state;
  const rootRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const registerRef = useRef<HTMLDivElement>(null);
  const curveRef = useRef<HTMLDivElement>(null);
  const runRef = useRef({ edge: 0.5, pan: 0, pending: 0, tour: 0, touring: false });
  const dragRef = useRef<Element | null>(null);
  const inView = useInView(rootRef);
  const reducedMotion = useReducedMotion() ?? false;
  const rows = geometry.compact ? Math.min(COMPACT_ROWS, wantedRows) : wantedRows;

  const hold = (cursor: number, source: HoldSource) => {
    dispatch({ cursor, source, type: "hold", view: { rows, window: span } });
  };

  const drop = () => {
    dispatch({ type: "drop" });
  };

  const engage = () => {
    if (runRef.current.touring) {
      drop();
    }

    runRef.current.touring = false;
    runRef.current.tour = -USER_IDLE_S;
  };

  const steer = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key === "Escape" && state.cursor !== null) {
      event.preventDefault();
      drop();

      return;
    }

    const next = steerTo(event.key, state.cursor ?? state.list, state, rows);

    if (next !== null) {
      event.preventDefault();
      event.stopPropagation();
      hold(next, "keys");
    }
  };

  const trackDrag = (clientX: number) => {
    const box = dragRef.current?.getBoundingClientRect();

    if (box !== undefined && box.width > 0) {
      runRef.current.edge = (clientX - box.left) / box.width;
    }
  };

  const grab = (event: PointerEvent<HTMLElement>) => {
    dragRef.current = event.currentTarget;
    trackDrag(event.clientX);
    hold(state.cursor ?? state.head, "curve");
  };

  const followDrag = useEffectEvent((event: globalThis.PointerEvent) => {
    trackDrag(event.clientX);
  });

  const endDrag = useEffectEvent(() => {
    if (dragRef.current !== null) {
      dragRef.current = null;
      drop();
    }
  });

  const pressAway = useEffectEvent((event: globalThis.PointerEvent) => {
    const inside =
      event.target instanceof Node && registerRef.current?.contains(event.target) === true;

    if (!inside && state.source === "row") {
      drop();
    }
  });

  const measure = useEffectEvent(() => {
    const root = rootRef.current;
    const body = bodyRef.current?.getBoundingClientRect();
    const register = registerRef.current?.getBoundingClientRect();
    const curve = curveRef.current?.getBoundingClientRect();

    if (root === null || body === undefined || register === undefined || curve === undefined) {
      return;
    }

    setGeometry({
      compact: root.clientWidth < COMPACT_WIDTH,
      curveHeight: curve.height,
      curveLeft: curve.left - body.left,
      curveTop: curve.top - body.top,
      curveWidth: curve.width,
      registerRight: register.right - body.left,
      registerTop: register.top - body.top,
      rowHeight: register.height / rows,
    });
  });

  const announce = useEffectEvent((cursor: number | null) => {
    onHold?.(cursor === null ? null : (trainer.read(cursor) ?? null));
  });

  useEffect(() => {
    announce(state.cursor);
  }, [state.cursor]);

  useEffect(() => {
    const observer = new ResizeObserver(() => {
      measure();
    });

    for (const element of [rootRef.current, registerRef.current, curveRef.current]) {
      if (element !== null) {
        observer.observe(element);
      }
    }

    return () => {
      observer.disconnect();
    };
  }, []);

  useEffect(() => {
    const listeners = new AbortController();
    const { signal } = listeners;

    window.addEventListener("pointermove", followDrag, { passive: true, signal });
    window.addEventListener("pointerup", endDrag, { signal });
    window.addEventListener("pointercancel", endDrag, { signal });
    document.addEventListener("pointerdown", pressAway, { capture: true, signal });

    return () => {
      listeners.abort();
    };
  }, []);

  const train = (dt: number) => {
    const run = runRef.current;

    run.pending += dt * stepsPerSecond;

    while (run.pending >= 1) {
      run.pending -= 1;

      if (trainer.latest() - state.head < MAX_LAG) {
        trainer.advance(parameters);
      }
    }
  };

  const panAtEdge = (dt: number) => {
    const run = runRef.current;
    const base = state.head - span + 1;
    const direction = run.edge < EDGE ? -1 : Number(run.edge > 1 - EDGE);

    if (dragRef.current === null || direction === 0) {
      run.pan = 0;

      return;
    }

    run.pan += dt * EDGE_SPEED;

    const steps = Math.floor(run.pan);

    if (steps > 0) {
      run.pan -= steps;
      hold((direction < 0 ? base : state.head) + direction * steps, "curve");
    }
  };

  const playTour = (dt: number) => {
    const run = runRef.current;

    if (state.cursor !== null && !run.touring) {
      return;
    }

    run.tour += dt;

    const stop = run.tour < 0 || !tour || reducedMotion ? null : tourOffset(run.tour, span);

    if (stop !== null) {
      run.touring = true;
      hold(state.head - stop.back, stop.source);
    } else if (run.touring) {
      run.touring = false;
      drop();
    }
  };

  const peakLoss = () => {
    let peak = 1;

    for (let step = state.head - span + 1; step <= state.head; step += 1) {
      peak = Math.max(peak, (trainer.read(step)?.loss ?? 0) * 1.28);
    }

    return peak;
  };

  useAnimationFrame((_, delta) => {
    if (!inView) {
      return;
    }

    const dt = clamp(delta / 1000, 0, 0.1);

    train(dt);
    panAtEdge(dt);
    playTour(dt);

    const live = trainer.latest();
    const peak = peakLoss();

    if (!isResting(state, live, peak)) {
      dispatch({
        dt,
        glide: !reducedMotion,
        live,
        oldest: trainer.oldest(),
        peak,
        type: "frame",
      });
    }
  });

  return {
    drop,
    engage,
    geometry,
    grab,
    hold,
    parameters,
    refs: { body: bodyRef, curve: curveRef, register: registerRef, root: rootRef },
    rows,
    setParameters,
    span,
    state,
    steer,
    trainer,
  };
};
