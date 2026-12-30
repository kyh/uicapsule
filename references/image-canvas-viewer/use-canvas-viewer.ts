import { useEffect, useEffectEvent, useLayoutEffect, useMemo, useReducer, useRef } from "react";
import type { KeyboardEvent as ReactKeyboardEvent } from "react";
import { useMotionValueEvent, useReducedMotion } from "motion/react";

import { fitLog, formatZoom, settlePlacement, zoomAbout, zoomRange } from "./canvas-math";
import type { Geometry, Point } from "./canvas-math";
import { useCanvasGestures } from "./use-canvas-gestures";
import type { WheelAction } from "./use-canvas-gestures";
import { useCanvasMotion } from "./use-canvas-motion";
import { useIdleTour } from "./use-idle-tour";

const noop = () => null;

const SETTLE_MS = 180;
const EPSILON = 0.004;
const ARROW_STEP = 90;

const ARROWS = new Map<string, Point>([
  ["ArrowDown", { x: 0, y: -1 }],
  ["ArrowLeft", { x: 1, y: 0 }],
  ["ArrowRight", { x: -1, y: 0 }],
  ["ArrowUp", { x: 0, y: 1 }],
]);

export interface CanvasView {
  /** Offset of the image centre from the viewport centre, in px. */
  x: number;
  y: number;
  /** 1 is the image at `imageWidth`. */
  zoom: number;
}

/** A place autoplay visits: a point in the image, 0 to 1 each way, and how far to zoom in. */
export interface CanvasStop {
  x: number;
  y: number;
  zoom: number;
}

interface ViewerState {
  aspect: number;
  atMax: boolean;
  atMin: boolean;
  dragging: boolean;
  settledZoom: string;
  view: { height: number; width: number };
  yielded: boolean;
}

type ViewerAction =
  | { type: "dragged"; dragging: boolean }
  | { type: "limited"; atMax: boolean; atMin: boolean }
  | { type: "loaded"; aspect: number }
  | { type: "measured"; height: number; width: number }
  | { type: "settled"; zoom: string }
  | { type: "touched" }
  | { type: "wentIdle" };

const reduce = (state: ViewerState, action: ViewerAction) => {
  switch (action.type) {
    case "dragged": {
      return { ...state, dragging: action.dragging };
    }

    case "limited": {
      return state.atMax === action.atMax && state.atMin === action.atMin
        ? state
        : { ...state, atMax: action.atMax, atMin: action.atMin };
    }

    case "loaded": {
      return { ...state, aspect: action.aspect };
    }

    case "measured": {
      return { ...state, view: { height: action.height, width: action.width } };
    }

    case "settled": {
      return state.settledZoom === action.zoom ? state : { ...state, settledZoom: action.zoom };
    }

    case "touched": {
      return state.yielded ? state : { ...state, yielded: true };
    }

    case "wentIdle": {
      return { ...state, yielded: false };
    }

    default: {
      return state;
    }
  }
};

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || target.matches("input, select, textarea"));

const isInToolbar = (target: EventTarget | null) =>
  target instanceof Element && target.closest("[role=toolbar]") !== null;

const TOUR_INTERVAL = 2700;

interface CanvasViewerOptions {
  aspect: number;
  autoPlay: boolean;
  fitRatio: number;
  glide: number;
  globalKeys: boolean;
  idleDelay: number;
  imageWidth: number;
  maxZoom: number;
  minZoom: number;
  onViewChange?: (view: CanvasView) => void;
  stops: readonly CanvasStop[];
  wheelAction: WheelAction;
  wheelSensitivity: number;
  zoomStep: number;
}

/** Everything the viewer does: gestures, shortcuts, buttons, resizing and the idle tour. */
export const useCanvasViewer = ({
  aspect,
  autoPlay,
  fitRatio,
  glide,
  globalKeys,
  idleDelay,
  imageWidth,
  maxZoom,
  minZoom,
  onViewChange,
  stops,
  wheelAction,
  wheelSensitivity,
  zoomStep,
}: CanvasViewerOptions) => {
  const reduceMotion = useReducedMotion() ?? false;
  const surface = useRef<HTMLDivElement | null>(null);
  const fitted = useRef(true);
  const idleTimer = useRef(0);
  const settleTimer = useRef(0);

  const [state, dispatch] = useReducer(reduce, {
    aspect,
    atMax: false,
    atMin: false,
    dragging: false,
    settledZoom: "100%",
    view: { height: 800, width: 1280 },
    yielded: false,
  });

  const { view } = state;

  const geometry = useMemo(
    () => ({
      fitRatio,
      imageHeight: imageWidth / state.aspect,
      imageWidth,
      maxZoom,
      minZoom,
      viewHeight: view.height,
      viewWidth: view.width,
    }),
    [fitRatio, imageWidth, maxZoom, minZoom, state.aspect, view.height, view.width],
  );

  const placedFor = useRef<Geometry>(geometry);

  const motionState = useCanvasMotion({ geometry, glide, instant: reduceMotion });
  const { log, x, y } = motionState.values;

  const touch = () => {
    fitted.current = false;
    window.clearTimeout(idleTimer.current);
    idleTimer.current = window.setTimeout(() => {
      dispatch({ type: "wentIdle" });
    }, idleDelay * 1000);
    dispatch({ type: "touched" });
  };

  const fit = (duration?: number) => {
    motionState.flyTo({ log: fitLog(geometry), x: 0, y: 0 }, { duration });
    fitted.current = true;
  };

  const reset = () => {
    motionState.flyTo({ log: 0, x: 0, y: 0 });
  };

  const zoomIn = () => {
    motionState.zoomBy(Math.log(zoomStep));
  };

  const zoomOut = () => {
    motionState.zoomBy(-Math.log(zoomStep));
  };

  const visit = ({ x: atX, y: atY, zoom }: CanvasStop) => {
    const target = Math.min(Math.log(maxZoom), fitLog(geometry) + Math.log(zoom));
    const size = Math.exp(target);

    motionState.flyTo(
      {
        log: target,
        x: (0.5 - atX) * geometry.imageWidth * size,
        y: (0.5 - atY) * geometry.imageHeight * size,
      },
      { duration: 1.3 },
    );
    fitted.current = false;
  };

  const gestures = useCanvasGestures({
    geometry,
    motion: motionState,
    onDoubleTap: (point) => {
      const { log: current } = motionState.read();

      const beyondFit = current - fitLog(geometry);

      if (beyondFit > Math.log(1.6) || beyondFit < -Math.log(1.2)) {
        fit();
      } else {
        motionState.flyTo(zoomAbout(motionState.read(), current + Math.log(2.6), point));
      }
    },
    onDraggingChange: (dragging) => {
      dispatch({ dragging, type: "dragged" });
    },
    onTouch: touch,
    surface,
    wheelAction,
    wheelSensitivity,
  });

  const runShortcut = (event: KeyboardEvent | ReactKeyboardEvent) => {
    const arrow = ARROWS.get(event.key);

    if (arrow) {
      const step = ARROW_STEP * (event.shiftKey ? 3 : 1);

      motionState.panBy({ x: arrow.x * step, y: arrow.y * step });

      return true;
    }

    const command = new Map([
      ["+", zoomIn],
      ["=", zoomIn],
      ["-", zoomOut],
      ["_", zoomOut],
      ["0", fit],
      ["1", reset],
    ]).get(event.key);

    command?.();

    return command !== undefined;
  };

  const onKeyDown = (event: KeyboardEvent | ReactKeyboardEvent) => {
    const isTaken =
      event.defaultPrevented ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      isTyping(event.target);

    if (isTaken || (ARROWS.has(event.key) && isInToolbar(event.target))) {
      return;
    }

    if (ARROWS.has(event.key) || "+=-_01".includes(event.key)) {
      touch();
    }

    if (runShortcut(event)) {
      event.preventDefault();
    }
  };

  const onWindowKeyDown = useEffectEvent(onKeyDown);

  useEffect(() => {
    if (!globalKeys) {
      return noop;
    }

    const listen = (event: KeyboardEvent) => {
      onWindowKeyDown(event);
    };

    window.addEventListener("keydown", listen);

    return () => {
      window.removeEventListener("keydown", listen);
    };
  }, [globalKeys]);

  const watchLimits = (value: number) => {
    const range = zoomRange(geometry);

    dispatch({
      atMax: value > range.max - EPSILON,
      atMin: value < range.min + EPSILON,
      type: "limited",
    });
  };

  const settle = () => {
    window.clearTimeout(settleTimer.current);
    settleTimer.current = window.setTimeout(() => {
      const placed = motionState.read();

      dispatch({ type: "settled", zoom: formatZoom(placed.log) });
      onViewChange?.({ x: placed.x, y: placed.y, zoom: Math.exp(placed.log) });
    }, SETTLE_MS);
  };

  useMotionValueEvent(log, "change", (value) => {
    watchLimits(value);
    settle();
  });
  useMotionValueEvent(x, "change", settle);
  useMotionValueEvent(y, "change", settle);

  useLayoutEffect(() => {
    const element = surface.current;

    if (!element) {
      return noop;
    }

    const measure = () => {
      dispatch({ height: element.clientHeight, type: "measured", width: element.clientWidth });
    };

    const observer = new ResizeObserver(measure);

    measure();
    observer.observe(element);

    return () => {
      observer.disconnect();
    };
  }, []);

  const refit = useEffectEvent((next: Geometry) => {
    const { current: last } = placedFor;

    if (
      last.fitRatio !== next.fitRatio ||
      last.imageHeight !== next.imageHeight ||
      last.imageWidth !== next.imageWidth
    ) {
      fitted.current = true;
    }

    placedFor.current = next;
    motionState.place(
      fitted.current
        ? { log: fitLog(next), x: 0, y: 0 }
        : settlePlacement(next, motionState.read()),
    );
    watchLimits(log.get());
  });

  useLayoutEffect(() => {
    refit(geometry);
  }, [geometry]);

  useEffect(
    () => () => {
      window.clearTimeout(idleTimer.current);
      window.clearTimeout(settleTimer.current);
    },
    [],
  );

  useIdleTour({
    enabled: autoPlay && !state.yielded && !reduceMotion && stops.length > 0,
    interval: TOUR_INTERVAL,
    onStep: (index) => {
      const stop = stops[index % (stops.length + 1)];

      if (stop) {
        visit(stop);
      } else {
        fit(1.3);
      }
    },
  });

  return {
    announcement: state.yielded ? `Zoom ${state.settledZoom}` : "",
    controls: {
      atMax: state.atMax,
      atMin: state.atMin,
      fit: () => {
        touch();
        fit();
      },
      log,
      reset: () => {
        touch();
        reset();
      },
      settledZoom: state.settledZoom,
      zoomIn: () => {
        touch();
        zoomIn();
      },
      zoomOut: () => {
        touch();
        zoomOut();
      },
    },
    dragging: state.dragging,
    geometry,
    handleAspect: (next: number) => {
      dispatch({ aspect: next, type: "loaded" });
    },
    rootHandlers: { onKeyDown: globalKeys ? undefined : onKeyDown },
    surface,
    surfaceProps: { ...gestures, role: "application", tabIndex: 0 },
    values: motionState.values,
  };
};
