import { useReducedMotion } from "motion/react";
import {
  useCallback,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useMemo,
  useReducer,
  useRef,
} from "react";
import type { MouseEvent, PointerEvent, RefObject } from "react";

import type { BinderSide } from "./binder-leaf";
import { createLeafEngine } from "./leaf-engine";

interface StopsAction {
  type: "open" | "jump" | "settle";
  from: number;
  to: number;
}

const between = (from: number, to: number, limit: number) => {
  const gap = to - from - 1;
  const count = Math.min(gap, Math.max(0, limit - 1));
  const near = Math.ceil(count / 2);

  return Array.from({ length: count }, (_, index) =>
    index < near ? from + 1 + index : to - (count - index),
  );
};

const openTo = (stops: number[], to: number, limit: number) => {
  const first = stops[0] ?? to;
  const last = stops.at(-1) ?? to;

  if (stops.includes(to)) {
    return stops;
  }

  const room = Math.max(1, limit - stops.length + 1);

  if (to > last) {
    return [...stops, ...between(last, to, room), to];
  }

  if (to < first) {
    return [to, ...between(to, first, room), ...stops];
  }

  return [...stops, to].toSorted((one, two) => one - two);
};

const stopsReducer = (limit: number) => (stops: number[], action: StopsAction) => {
  if (action.type === "open") {
    return openTo(stops, action.to, limit);
  }

  if (action.type === "jump") {
    return [action.to];
  }

  const kept = stops.filter((stop) => stop >= action.from && stop <= action.to);

  return kept.length === stops.length ? stops : kept;
};

interface Drag {
  gain: number;
  id: number;
  locked: boolean;
  speed: number;
  time: number;
  x: number;
  y: number;
}

interface LeafTurnOptions {
  count: number;
  curl?: number;
  duration?: number;
  onValueChange: (value: number) => void;
  pageHeight: number;
  pageWidth: number;
  peek: BinderSide | null;
  riffle?: number;
  single: boolean;
  slices: number;
  spine: number;
  value: number;
}

export interface BinderLayers {
  left: RefObject<HTMLDivElement | null>;
  right: RefObject<HTMLDivElement | null>;
  rings: RefObject<HTMLDivElement | null>;
}

type RootPointer = PointerEvent<HTMLDivElement>;

export const DEFAULT_SLICES = 16;

const DRAG_THRESHOLD = 6;
const LEAN = 0.06;

const isEditable = (target: EventTarget) =>
  target instanceof Element && target.closest("input, textarea, [data-still]") !== null;

const locate = (event: RootPointer, spine: number) => {
  const box = event.currentTarget.getBoundingClientRect();
  const scale = box.width / event.currentTarget.offsetWidth;
  const across = (event.clientY - box.top) / box.height - 0.5;

  return {
    lean: Math.min(1, Math.max(-1, across * 2)) * LEAN,
    x: (event.clientX - box.left) / scale - spine,
  };
};

const useLeafEngine = (options: LeafTurnOptions, layers: BinderLayers) => {
  const { curl = 1, duration = 0.9, riffle = 5 } = options;
  const { pageHeight, pageWidth, single, slices, value } = options;
  const eye = single ? pageWidth / 2 : 0;
  const reduced = useReducedMotion() ?? false;
  const [stops, dispatch] = useReducer(stopsReducer(riffle), [value]);

  const engine = useMemo(
    () =>
      createLeafEngine((from, to) => {
        dispatch({ from, to, type: "settle" });
      }),
    [],
  );

  const { left, right, rings } = layers;

  useLayoutEffect(() => {
    if (left.current && right.current && rings.current) {
      engine.attach({ left: left.current, right: right.current, rings: rings.current });
    }
  }, [engine, left, right, rings]);

  useLayoutEffect(() => {
    engine.configure({
      curl,
      duration,
      eye,
      height: pageHeight,
      slices,
      stagger: duration * 0.12,
      width: pageWidth,
    });
  }, [curl, duration, engine, eye, pageHeight, pageWidth, slices]);

  useLayoutEffect(() => {
    dispatch({ from: value, to: value, type: reduced ? "jump" : "open" });
  }, [reduced, value]);

  useLayoutEffect(() => {
    if (stops.includes(value)) {
      engine.sync(stops, value);
    }
  }, [engine, stops, value]);

  useEffect(() => {
    document.addEventListener("visibilitychange", engine.wake);

    return () => {
      document.removeEventListener("visibilitychange", engine.wake);
      engine.stop();
    };
  }, [engine]);

  return { dispatch, engine, reduced, stops };
};

/** Owns the leaves in the air: who is turning, who is held, and what lands. */
export const useLeafTurns = (options: LeafTurnOptions, layers: BinderLayers) => {
  const { count, onValueChange, pageWidth, peek, single, spine, value } = options;
  const { dispatch, engine, reduced, stops } = useLeafEngine(options, layers);
  const drag = useRef<Drag | null>(null);
  const dragged = useRef(false);
  const turning = stops.length > 1;

  const lift = useCallback(
    (side: BinderSide, amount: number) => {
      const to = side === "right" ? value + 1 : value - 1;

      if (amount === 0) {
        engine.peel(0);
      } else if (!reduced && !turning && to >= 0 && to < count) {
        engine.peel(amount);
        dispatch({ from: to, to, type: "open" });
      }
    },
    [count, dispatch, engine, reduced, turning, value],
  );

  const show = useEffectEvent((side: BinderSide | null) => {
    lift(side ?? "right", side === null ? 0 : 1);
  });

  useEffect(() => {
    show(peek);
  }, [peek]);

  const turn = (to: number) => {
    if (to >= 0 && to < count) {
      engine.peel(0);
      onValueChange(to);
    }
  };

  const begin = (event: RootPointer, held: Drag) => {
    const { lean, x } = locate(event, spine);
    const forward = x < held.x;
    const to = forward ? value + 1 : value - 1;

    if (turning && engine.catchLeaf(x)) {
      return true;
    }

    if (to < 0 || to >= count || (!single && forward !== held.x > 0)) {
      return false;
    }

    const arm = !forward && single ? pageWidth * 0.8 : Math.abs(held.x);

    held.gain = !forward && single ? 2.1 : 1;
    engine.grab(forward ? [value, to] : [to, value], arm, forward ? x : -arm, lean);
    dispatch({ from: to, to, type: "open" });

    return true;
  };

  const move = (event: RootPointer) => {
    const held = drag.current;

    if (held?.id !== event.pointerId) {
      return;
    }

    const { lean, x } = locate(event, spine);

    if (held.locked) {
      const elapsed = Math.max(1, event.timeStamp - held.time);

      held.speed += (((x - held.x) * 1000) / elapsed - held.speed) * Math.min(1, elapsed / 40);
      held.time = event.timeStamp;
      engine.pull((x - held.x) * held.gain, lean, Math.sign(held.x - x));
      held.x = x;
    } else if (Math.abs(event.clientY - held.y) > DRAG_THRESHOLD) {
      drag.current = null;
    } else if (Math.abs(x - held.x) > DRAG_THRESHOLD) {
      if (begin(event, held)) {
        held.locked = true;
        held.x = x;
        held.time = event.timeStamp;
        dragged.current = true;
        event.currentTarget.setPointerCapture(event.pointerId);
      } else {
        drag.current = null;
      }
    }
  };

  const release = (event: RootPointer) => {
    const held = drag.current;

    drag.current = null;

    if (held?.locked !== true) {
      return;
    }

    const landed = engine.release(event.timeStamp - held.time > 90 ? 0 : held.speed) ?? value;

    if (reduced) {
      dispatch({ from: landed, to: landed, type: "jump" });
    }

    if (landed !== value) {
      onValueChange(landed);
    }
  };

  const bind = {
    onClickCapture: (event: MouseEvent<HTMLDivElement>) => {
      if (dragged.current) {
        event.stopPropagation();
        event.preventDefault();
        dragged.current = false;
      }
    },
    onPointerCancel: release,
    onPointerDown: (event: RootPointer) => {
      dragged.current = false;

      if (event.button === 0 && event.isPrimary && !isEditable(event.target)) {
        drag.current = {
          gain: 1,
          id: event.pointerId,
          locked: false,
          speed: 0,
          time: event.timeStamp,
          x: locate(event, spine).x,
          y: event.clientY,
        };
      }
    },
    onPointerMove: move,
    onPointerUp: release,
  };

  return { bind, engine, lift, stops, turn, turning };
};
