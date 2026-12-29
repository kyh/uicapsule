import { useCallback, useEffect, useMemo, useReducer, useRef } from "react";
import { animate, useInView, useMotionValue, useReducedMotion } from "motion/react";
import type { AnimationPlaybackControls } from "motion/react";

import { createInk, createScript, inkPath } from "./ink";
import type { Ink, Point } from "./ink";
import type { Wordmark } from "./wordmark";

const FRAMES_PER_SECOND = 24;
const WIPE_SECONDS = 0.4;
const SKIP_SECONDS = 0.22;
const HOME_DELAY = 160;
const TOUCH_HOME_DELAY = 1800;
const IDLE_DELAY = 3500;
const UNDERLINE_WEIGHT = 2.2;
const RIDER_WIDTH = 72;
const TOUR = [0, 0.6, 1];

const noop = () => null;

const timecode = (seconds: number) => {
  const frames = Math.round(seconds * FRAMES_PER_SECOND);

  return [
    Math.floor(frames / FRAMES_PER_SECOND / 60),
    Math.floor(frames / FRAMES_PER_SECOND) % 60,
    frames % FRAMES_PER_SECOND,
  ]
    .map((part) => String(part).padStart(2, "0"))
    .join(":");
};

const ease = (value: number) => {
  const clamped = Math.min(1, Math.max(0, value));

  return clamped < 0.5 ? 4 * clamped ** 3 : 1 - (-2 * clamped + 2) ** 3 / 2;
};

const headingOf = (from: Point | undefined, to: Point | undefined) => {
  if (!from || !to) {
    return [1, 0] satisfies Point;
  }

  const span = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1;

  return [(to[0] - from[0]) / span, (to[1] - from[1]) / span] satisfies Point;
};

const facing = (points: Point[], goal: Point | undefined) => {
  const end = points.at(-1);

  if (!end || !goal) {
    return points;
  }

  const [x, y] = headingOf(points.at(-2), end);

  return x * (goal[0] - end[0]) + y * (goal[1] - end[1]) < 0 ? points.toReversed() : points;
};

const bridgeBetween = (wet: Point[], goal: Point[]) => {
  const end = wet.at(-1);
  const start = goal.at(0);

  if (!end || !start) {
    return [];
  }

  const gap = Math.hypot(start[0] - end[0], start[1] - end[1]);
  const swing = Math.min(70, gap * 0.22);
  const leaving = headingOf(wet.at(-2), end);
  const arriving = headingOf(start, goal.at(1));

  return [
    [end[0] + leaving[0] * swing, end[1] + leaving[1] * swing + swing * 0.25],
    [
      (end[0] + start[0]) / 2 + (start[1] - end[1]) * 0.12,
      (end[1] + start[1]) / 2 - (start[0] - end[0]) * 0.12,
    ],
    [start[0] - arriving[0] * swing * 0.4, start[1] - arriving[1] * swing * 0.4 + swing * 0.12],
  ] satisfies Point[];
};

interface PenState {
  active: string | null;
  beat: number;
  engaged: boolean;
  phase: "blank" | "wiping" | "writing" | "written";
  riding: boolean;
}

type PenAction =
  | { type: "aim"; active: string | null }
  | { type: "beat" }
  | { type: "engage"; engaged: boolean }
  | { type: "phase"; phase: PenState["phase"] }
  | { type: "ride"; riding: boolean };

const reduce = (state: PenState, action: PenAction) => {
  switch (action.type) {
    case "aim": {
      return { ...state, active: action.active };
    }

    case "beat": {
      return { ...state, beat: state.beat + 1 };
    }

    case "engage": {
      return { ...state, engaged: action.engaged };
    }

    case "phase": {
      return { ...state, beat: 0, phase: action.phase };
    }

    case "ride": {
      return state.riding === action.riding ? state : { ...state, riding: action.riding };
    }

    default: {
      return state;
    }
  }
};

interface Trail {
  resting?: boolean;
  from: number;
  ink: Ink;
  to: number;
}

interface Stop {
  cue: number;
  element: HTMLElement;
}

interface PenOptions {
  autoplay: boolean;
  contrast: number;
  /** Seconds the wordmark takes to write. */
  duration: number;
  pace: number;
  roughness: number;
  weight: number;
  wordmark: Wordmark;
}

/** One pen for the whole footer: it writes the wordmark, then its ink runs to whatever is pointed at. */
export const usePen = ({
  autoplay,
  contrast,
  duration,
  pace,
  roughness,
  weight,
  wordmark,
}: PenOptions) => {
  const [state, dispatch] = useReducer(reduce, {
    active: null,
    beat: 0,
    engaged: false,
    phase: "blank",
    riding: false,
  });

  const layerRef = useRef<HTMLDivElement>(null);
  const markRef = useRef<HTMLSpanElement>(null);
  const stopsRef = useRef(new Map<string, Stop>());
  const trailRef = useRef<Trail>(null);
  const writingRef = useRef<AnimationPlaybackControls>(null);
  const runningRef = useRef<AnimationPlaybackControls>(null);
  const homeTimerRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  const cueRef = useRef(0);
  const activeRef = useRef<string>(null);
  const phaseRef = useRef<PenState["phase"]>("blank");
  const letters = useMotionValue("");
  const underline = useMotionValue("");
  const riderX = useMotionValue(0);
  const riderY = useMotionValue(0);
  const riderText = useMotionValue(timecode(0));
  const written = useMotionValue(0);
  const inView = useInView(markRef, { amount: 0.6 });
  const reducedMotion = useReducedMotion() === true;

  const script = useMemo(
    () => createScript(wordmark.strokes, { contrast, roughness, weight: wordmark.weight * weight }),
    [contrast, roughness, weight, wordmark],
  );

  const setPhase = (phase: PenState["phase"]) => {
    phaseRef.current = phase;
    dispatch({ phase, type: "phase" });
  };

  const ride = ([x, y]: Point, seconds: number, dock?: Point | null, docked = 0) => {
    const limit = (layerRef.current?.offsetWidth ?? 0) - RIDER_WIDTH;

    const free = [x + 14, y - 26] satisfies Point;
    const resting = dock ?? free;

    riderX.set(Math.max(0, Math.min(limit, free[0] + (resting[0] - free[0]) * docked)));
    riderY.set(free[1] + (resting[1] - free[1]) * docked);
    riderText.set(timecode(seconds));
  };

  const boxOf = (element: HTMLElement | null) => {
    const layer = layerRef.current?.getBoundingClientRect();
    const box = element?.getBoundingClientRect();

    return layer && box && box.width > 0
      ? {
          bottom: box.bottom - layer.top,
          left: box.left - layer.left,
          middle: box.top + box.height / 2 - layer.top,
          width: box.width,
        }
      : null;
  };

  const dockFor = (id: string | null) => {
    const element = id === null ? markRef.current : stopsRef.current.get(id)?.element.closest("a");
    const box = boxOf(element ?? null);

    return box ? ([box.left + box.width + 10, box.middle - 9] satisfies Point) : null;
  };

  const lineFor = (id: string | null) => {
    const box = boxOf(id === null ? markRef.current : (stopsRef.current.get(id)?.element ?? null));

    if (!box) {
      return [];
    }

    const at = (across: number, below: number) =>
      [box.left + box.width * across, box.bottom + below] satisfies Point;

    if (id !== null) {
      return [at(-0.02, 3), at(0.24, 1.6), at(0.52, 3.4), at(0.78, 1.8), at(1.03, 2.6)];
    }

    const unit = box.width / 100;

    return [
      at(0.07, 7 * unit),
      at(0.3, 4.4 * unit),
      at(0.58, 4.6 * unit),
      at(0.86, 1.8 * unit),
      at(0.98, 3 * unit),
      at(0.91, 6.4 * unit),
      at(0.7, 6.8 * unit),
    ];
  };

  const inkOptions = { contrast: contrast * 0.6, roughness, weight: UNDERLINE_WEIGHT * weight };

  const show = (trail: Trail | null) => {
    trailRef.current = trail;
    underline.set(trail ? inkPath(trail.ink, trail.from, trail.to) : "");
  };

  const settle = (id: string | null) => {
    runningRef.current?.stop();
    const line = lineFor(id);

    if (line.length > 0) {
      const ink = createInk(line, inkOptions);
      show({ from: 0, ink, resting: true, to: ink.length });
    }
  };

  const run = (id: string | null) => {
    const line = lineFor(id);

    if (reducedMotion || line.length === 0) {
      settle(id);

      return;
    }

    runningRef.current?.stop();
    const trail = trailRef.current;

    const visible = trail
      ? trail.ink.samples
          .filter(({ distance }) => distance >= trail.from && distance <= trail.to)
          .filter((_, index) => index % 8 === 0)
          .map(({ point }) => point)
      : [];

    const wet = trail?.resting === true ? facing(visible, line.at(2)) : visible;
    const from = wet.at(-1)?.[0] ?? 0;
    const goal = id !== null && from > (line.at(-1)?.[0] ?? 0) ? line.toReversed() : line;
    const bridge = bridgeBetween(wet, goal);
    const dock = dockFor(id);
    const ink = createInk([...wet, ...bridge, ...goal], inkOptions);
    const goalLength = createInk(goal, inkOptions).length;
    const wetLength = wet.length > 1 ? createInk(wet, inkOptions).length : 0;
    const cue = id === null ? duration : (stopsRef.current.get(id)?.cue ?? 0);
    const cueBefore = cueRef.current;
    const seconds = Math.min(1.1, 0.5 + (ink.length - goalLength - wetLength) / 1600);
    const riding = phaseRef.current === "written" && wet.length > 0;

    dispatch({ riding, type: "ride" });
    runningRef.current = animate(0, 1, {
      duration: seconds,
      ease: "linear",
      onComplete: () => {
        show({ from: ink.length - goalLength, ink, resting: true, to: ink.length });

        if (phaseRef.current === "written") {
          dispatch({ riding: false, type: "ride" });
        }
      },
      onUpdate: (progress) => {
        const head = wetLength + (ink.length - wetLength) * ease(progress / 0.86);
        const tail = (ink.length - goalLength) * ease((progress - 0.14) / 0.86);

        show({ from: tail, ink, to: head });

        if (riding) {
          cueRef.current = cueBefore + (cue - cueBefore) * ease(progress);
          const tip = ink.samples.find(({ distance }) => distance >= head) ?? ink.samples.at(-1);

          if (tip) {
            ride(tip.point, cueRef.current, dock, ease((progress - 0.45) / 0.55));
          }
        }
      },
    });
  };

  const retract = () => {
    runningRef.current?.stop();
    const trail = trailRef.current;

    if (trail && activeRef.current === null) {
      runningRef.current = animate(trail.from, trail.to, {
        duration: WIPE_SECONDS,
        ease: "easeInOut",
        onComplete: () => {
          show(null);
        },
        onUpdate: (from) => {
          show({ ...trail, from });
        },
      });
    }
  };

  const finish = () => {
    letters.set(script.pathAt(1, 0));
    cueRef.current = duration;
    setPhase("written");
    dispatch({ riding: false, type: "ride" });

    if (activeRef.current === null) {
      run(null);
    }
  };

  const advance = (time: number) => {
    letters.set(script.pathAt(time, 0));
    const box = boxOf(markRef.current);
    const tip = script.penAt(time);

    if (box && tip) {
      const scale = box.width / wordmark.width;
      const top = box.bottom - wordmark.height * scale;
      ride([box.left + tip[0] * scale, top + tip[1] * scale], time * duration);
    }
  };

  const pen = (from: number, seconds: number) => {
    written.set(from);
    writingRef.current = animate(written, 1, {
      duration: seconds,
      ease: from === 0 ? "linear" : "easeOut",
      onComplete: finish,
      onUpdate: advance,
    });
  };

  const write = () => {
    if (reducedMotion) {
      finish();

      return;
    }

    if (phaseRef.current === "writing" || phaseRef.current === "wiping") {
      return;
    }

    const begin = () => {
      cueRef.current = 0;
      setPhase("writing");
      dispatch({ riding: true, type: "ride" });
      pen(0, duration);
    };

    writingRef.current?.stop();
    retract();

    if (phaseRef.current === "blank") {
      begin();

      return;
    }

    setPhase("wiping");
    writingRef.current = animate(0, 1, {
      duration: WIPE_SECONDS,
      ease: "easeInOut",
      onComplete: begin,
      onUpdate: (wiped) => {
        letters.set(script.pathAt(1, wiped));
      },
    });
  };

  const skip = () => {
    if (phaseRef.current === "writing") {
      writingRef.current?.stop();
      pen(written.get(), SKIP_SECONDS);
    }
  };

  const aim = (id: string | null) => {
    clearTimeout(homeTimerRef.current);

    if (activeRef.current === id) {
      return;
    }

    activeRef.current = id;
    dispatch({ active: id, type: "aim" });

    if (id === null && phaseRef.current !== "written") {
      retract();
    } else {
      run(id);
    }
  };

  const clear = () => {
    writingRef.current?.stop();
    letters.set("");
    show(null);
    setPhase("blank");
    dispatch({ riding: false, type: "ride" });
  };

  const latest = { aim, clear, settle, write };
  const latestRef = useRef(latest);

  useEffect(() => {
    latestRef.current = latest;
  });

  useEffect(() => {
    if (inView) {
      latestRef.current.write();
    } else {
      latestRef.current.clear();
    }
  }, [inView]);

  useEffect(() => {
    if (phaseRef.current === "written") {
      letters.set(script.pathAt(1, 0));
      latestRef.current.settle(activeRef.current);
    }
  }, [letters, script]);

  useEffect(() => {
    const layer = layerRef.current;
    const mark = markRef.current;

    if (!layer || !mark) {
      return noop;
    }

    const observer = new ResizeObserver(() => {
      if (phaseRef.current === "written") {
        latestRef.current.settle(activeRef.current);
      }
    });

    observer.observe(layer);
    observer.observe(mark);

    return () => {
      observer.disconnect();
    };
  }, []);

  const held = state.engaged && state.active !== null;
  const touring = autoplay && inView && !held && !reducedMotion && state.phase === "written";

  useEffect(() => {
    if (!touring) {
      return noop;
    }

    const timer = setTimeout(
      () => {
        if (state.engaged) {
          dispatch({ engaged: false, type: "engage" });

          return;
        }

        const ids = [...stopsRef.current.keys()];
        const place = TOUR[state.beat];

        if (place !== undefined) {
          latestRef.current.aim(ids[Math.round(place * (ids.length - 1))] ?? null);
        } else if (state.beat === TOUR.length) {
          latestRef.current.aim(null);
        } else {
          latestRef.current.write();
        }

        dispatch({ type: "beat" });
      },
      state.engaged ? IDLE_DELAY : pace * 1000,
    );

    return () => {
      clearTimeout(timer);
    };
  }, [pace, state.beat, state.engaged, touring]);

  useEffect(
    () => () => {
      writingRef.current?.stop();
      runningRef.current?.stop();
      clearTimeout(homeTimerRef.current);
    },
    [],
  );

  const register = useCallback((id: string, stop: Stop) => {
    stopsRef.current.set(id, stop);

    return () => {
      stopsRef.current.delete(id);
    };
  }, []);

  return {
    active: state.active,
    layerRef,
    letters,
    markRef,
    point: (id: string) => {
      dispatch({ engaged: true, type: "engage" });
      aim(id);
    },
    register,
    release: (pointerType = "mouse") => {
      clearTimeout(homeTimerRef.current);
      homeTimerRef.current = setTimeout(
        () => {
          latestRef.current.aim(null);
        },
        pointerType === "mouse" ? HOME_DELAY : TOUCH_HOME_DELAY,
      );
    },
    rewrite: () => {
      dispatch({ engaged: true, type: "engage" });
      write();
    },
    riderText,
    riderX,
    riderY,
    riding: state.riding,
    skip,
    underline,
    wordmark,
    writing: state.phase === "writing",
  };
};

export type Pen = ReturnType<typeof usePen>;
