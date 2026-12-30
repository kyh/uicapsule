import { useEffect, useMemo, useReducer, useRef } from "react";
import { animate, useMotionValue, useReducedMotion, useSpring } from "motion/react";
import type { MotionValue } from "motion/react";

import type { PencilMark } from "./pencil-mark";
import type {
  RulerBody,
  RulerEdge,
  RulerGuide,
  RulerPose,
  RulerSnap,
  SheetPoint,
} from "./ruler-geometry";
import {
  clamp,
  dock,
  guideLength,
  pointAlong,
  poseFor,
  snapAlong,
  stepOf,
  toRuler,
} from "./ruler-geometry";

const noop = () => null;

const IDLE = 6000;
const KEYBOARD_HELD = "[data-slot=drafting-ruler] :focus-visible";
const RIGHT_ANGLE = 90;
const DETENT = 15;

export type RulerGrip = "none" | "slide" | "swing";

export interface HeldPencil {
  drawing: boolean;
  /** The cursor line shows without a pencil while the pointer is over the middle. */
  edge: RulerEdge | null;
}

interface RulerState {
  grip: RulerGrip;
  marks: readonly PencilMark[];
  nextId: number;
  pencil: HeldPencil | null;
  said: string;
  touring: boolean;
}

type RulerAction =
  | { type: "clear-demo" }
  | { type: "erase"; id: number }
  | { type: "grip"; grip: RulerGrip }
  | { type: "mark"; keep: number; mark: Omit<PencilMark, "id">; said: string }
  | { type: "pencil"; pencil: HeldPencil | null }
  | { type: "stamp"; marks: readonly Omit<PencilMark, "id">[] }
  | { type: "tour"; touring: boolean }
  | { type: "undo" };

const samePencil = (a: HeldPencil | null, b: HeldPencil | null) =>
  a?.edge === b?.edge && a?.drawing === b?.drawing;

const reduce = (state: RulerState, action: RulerAction) => {
  switch (action.type) {
    case "clear-demo": {
      return { ...state, marks: state.marks.filter((mark) => !mark.demo) };
    }

    case "erase": {
      return {
        ...state,
        marks: state.marks.filter((mark) => mark.id !== action.id),
        said: "Line erased",
      };
    }

    case "grip": {
      return { ...state, grip: action.grip, pencil: null };
    }

    case "mark": {
      return {
        ...state,
        marks: [...state.marks, { ...action.mark, id: state.nextId }].slice(-action.keep),
        nextId: state.nextId + 1,
        said: action.said,
      };
    }

    case "pencil": {
      return samePencil(state.pencil, action.pencil) ? state : { ...state, pencil: action.pencil };
    }

    case "stamp": {
      return {
        ...state,
        marks: action.marks.map((mark, index) => ({ ...mark, id: state.nextId + index })),
        nextId: state.nextId + action.marks.length,
      };
    }

    case "tour": {
      return state.touring === action.touring
        ? state
        : { ...state, grip: "none" as const, pencil: null, touring: action.touring };
    }

    case "undo": {
      return { ...state, marks: state.marks.slice(0, -1), said: "Last line erased" };
    }

    default: {
      return state;
    }
  }
};

interface RulerOptions {
  autoPlay: boolean;
  body: RulerBody;
  bounds: { bottom: number; left: number; right: number; top: number };
  guides: readonly RulerGuide[];
  maxMarks: number;
  onMeasure?: (centimetres: number) => void;
  snap: RulerSnap;
  speed: number;
}

const SETTLE = { bounce: 0.18, type: "spring", visualDuration: 0.32 } as const;

const STILL: SheetPoint = { x: 0, y: 0 };

const markFor = (
  pose: RulerPose,
  body: RulerBody,
  edge: RulerEdge,
  span: readonly [number, number],
  demo: boolean,
) => ({
  ...pointAlong(pose, body, edge, Math.min(...span)),
  angle: pose.angle,
  demo,
  edge,
  length: Math.abs(span[1] - span[0]),
});

export const useRuler = ({
  autoPlay,
  body,
  bounds,
  guides,
  maxMarks,
  onMeasure,
  snap,
  speed,
}: RulerOptions) => {
  const still = useReducedMotion() === true;

  const [state, dispatch] = useReducer(reduce, {
    grip: "none",
    marks: [],
    nextId: 1,
    pencil: null,
    said: "",
    touring: autoPlay,
  });

  const [first] = guides;
  const rest = first ? poseFor(first, body) : { x: 0, y: 0 };
  const x = useMotionValue(rest.x + 0.5);
  const y = useMotionValue(rest.y + 0.8);
  const angle = useMotionValue(0);
  const lift = useMotionValue(0);
  const press = useMotionValue(0);
  const from = useMotionValue(0);
  const tip = useMotionValue(0);
  const glide = useSpring(tip, { damping: 110, stiffness: 4000 });
  const drawn = still ? tip : glide;

  const idle = useRef(0);
  const busy = useRef(false);
  const lowering = useRef(0);
  const nextGuide = useRef(0);
  const aim = useRef<RulerPose | null>(null);
  const cut = useRef(body.length);
  const offset = useRef({ angle: 0, x: 0, y: 0 });

  const pose = () => ({ angle: angle.get(), x: x.get(), y: y.get() });

  const settle = (value: MotionValue<number>, target: number, velocity = 0) => {
    if (still) {
      value.jump(target);
    } else {
      animate(value, target, { ...SETTLE, velocity });
    }
  };

  const settlePose = (target: RulerPose, velocity = STILL) => {
    const next = {
      angle: target.angle,
      x: clamp(target.x, bounds.left, bounds.right),
      y: clamp(target.y, bounds.top, bounds.bottom),
    };

    aim.current = next;
    settle(x, next.x, velocity.x);
    settle(y, next.y, velocity.y);
    settle(angle, next.angle);
  };

  const wake = () => {
    dispatch({ touring: false, type: "tour" });
    window.clearTimeout(idle.current);

    if (autoPlay) {
      const resume = () => {
        idle.current = window.setTimeout(() => {
          if (busy.current || document.querySelector(KEYBOARD_HELD)) {
            resume();
          } else {
            dispatch({ touring: true, type: "tour" });
          }
        }, IDLE);
      };

      resume();
    }
  };

  const freeze = () => {
    aim.current = null;

    for (const value of [x, y, angle]) {
      value.stop();
    }
  };

  const nudge = () => {
    settle(lift, 0.35);
    window.clearTimeout(lowering.current);
    lowering.current = window.setTimeout(() => {
      settle(lift, 0);
    }, 260);
  };

  const commit = (edge: RulerEdge) => {
    const span = [from.get(), tip.get()] as const;
    const length = Math.abs(span[1] - span[0]);

    settle(press, 0);
    dispatch({ pencil: { drawing: false, edge }, type: "pencil" });

    if (length >= stepOf(edge, "fine") * 0.9) {
      dispatch({
        keep: maxMarks,
        mark: markFor(pose(), body, edge, span, false),
        said: `${length.toFixed(1)} centimetre line drawn`,
        type: "mark",
      });
      onMeasure?.(length);
    }
  };

  const pencil = {
    cancel: (edge: RulerEdge) => {
      settle(press, 0);
      dispatch({ pencil: { drawing: false, edge }, type: "pencil" });
    },
    commit,
    down: (edge: RulerEdge) => {
      wake();
      from.jump(tip.get());
      settle(press, 1);
      dispatch({ pencil: { drawing: true, edge }, type: "pencil" });
    },
    hover: (edge: RulerEdge | null, along: number) => {
      const target = edge ? snapAlong(along, edge, snap, body) : along;

      if (state.pencil === null) {
        tip.jump(target);
        glide.jump(target);
      } else {
        tip.set(target);
      }

      dispatch({ pencil: { drawing: state.pencil?.drawing ?? false, edge }, type: "pencil" });
    },
    leave: () => {
      settle(press, 0);
      dispatch({ pencil: null, type: "pencil" });
    },
  };

  const slide = {
    end: () => {
      const velocity = { x: x.getVelocity(), y: y.getVelocity() };

      const landing = {
        angle: angle.get(),
        x: x.get() + velocity.x * 0.06,
        y: y.get() + velocity.y * 0.06,
      };

      settlePose(dock(landing, guides, body), velocity);
      settle(lift, 0);
      dispatch({ grip: "none", type: "grip" });
    },
    move: (point: SheetPoint) => {
      x.set(clamp(point.x + offset.current.x, bounds.left, bounds.right));
      y.set(clamp(point.y + offset.current.y, bounds.top, bounds.bottom));
    },
    start: (point: SheetPoint) => {
      wake();
      freeze();
      offset.current = { angle: 0, x: x.get() - point.x, y: y.get() - point.y };
      settle(lift, 1);
      dispatch({ grip: "slide", type: "grip" });
    },
  };

  const bearing = (point: SheetPoint) =>
    (Math.atan2(y.get() - point.y, x.get() - point.x) * 180) / Math.PI;

  const swing = {
    end: () => {
      settlePose(dock(pose(), guides, body));
      settle(lift, 0);
      dispatch({ grip: "none", type: "grip" });
    },
    move: (point: SheetPoint) => {
      const raw = bearing(point) + offset.current.angle;
      const wrapped = ((((raw + 180) % 360) + 360) % 360) - 180;
      const detent = Math.round(wrapped / DETENT) * DETENT;

      angle.set(
        clamp(
          Math.abs(wrapped - detent) < 1.6 ? detent : Math.round(wrapped * 10) / 10,
          -RIGHT_ANGLE,
          RIGHT_ANGLE,
        ),
      );
    },
    start: (point: SheetPoint) => {
      wake();
      freeze();
      offset.current = { angle: angle.get() - bearing(point), x: 0, y: 0 };
      settle(lift, 1);
      dispatch({ grip: "swing", type: "grip" });
    },
    to: (degrees: number) => {
      wake();
      nudge();
      settlePose({ ...(aim.current ?? pose()), angle: degrees });
    },
  };

  const keys = {
    fit: () => {
      const guide = guides[nextGuide.current % Math.max(1, guides.length)];

      wake();
      nudge();
      nextGuide.current += 1;
      settlePose(guide ? poseFor(guide, body) : { ...pose(), angle: 0 });
    },
    move: (dx: number, dy: number) => {
      wake();
      nudge();

      const now = aim.current ?? pose();

      settlePose({ ...now, x: now.x + dx, y: now.y + dy });
    },
  };

  const touring = state.touring && !still && guides.length > 0;

  useEffect(() => {
    if (!touring) {
      return noop;
    }

    let live = true;
    const running = new Set<{ stop: () => void }>();
    const pace = 1 / speed;

    const wait = async (seconds: number) => {
      const clock = animate(0, 1, { duration: seconds * pace });

      running.add(clock);
      await clock;
    };

    const play = (
      value: MotionValue<number>,
      target: number,
      visualDuration: number,
      bounce = 0,
    ) => {
      const control = animate(value, target, {
        bounce,
        type: "spring",
        visualDuration: visualDuration * pace,
      });

      running.add(control);
    };

    const step = async (index: number) => {
      const guide = guides[index % guides.length];

      if (!live || !guide) {
        return;
      }

      const { edge } = guide;
      const target = poseFor(guide, body);
      const length = snapAlong(guideLength(guide), edge, snap, body);

      play(lift, 1, 0.3);
      play(x, target.x, 0.75, 0.1);
      play(y, target.y, 0.75, 0.1);
      play(angle, target.angle, 0.75, 0.12);
      await wait(0.85);

      if (live) {
        play(lift, 0, 0.25, 0.2);
        from.jump(0);
        tip.jump(0);
        glide.jump(0);
        press.jump(0);
        dispatch({ pencil: { drawing: false, edge }, type: "pencil" });
        await wait(0.45);
      }

      if (live) {
        play(press, 1, 0.14);
        dispatch({ pencil: { drawing: true, edge }, type: "pencil" });
        await wait(0.16);
      }

      if (live) {
        const duration = (0.5 + length * 0.12) * pace;

        const stroke = animate(0, length, {
          duration,
          ease: [0.45, 0, 0.3, 1],
          onUpdate: (along) => {
            tip.set(snapAlong(along, edge, snap, body));
          },
        });

        running.add(stroke);
        await wait(duration / pace + 0.25);
      }

      if (live) {
        play(press, 0, 0.2);
        dispatch({
          keep: maxMarks,
          mark: markFor({ ...target }, body, edge, [0, length], true),
          said: "",
          type: "mark",
        });
        dispatch({ pencil: { drawing: false, edge }, type: "pencil" });
        await wait(0.4);
      }

      if (live) {
        dispatch({ pencil: null, type: "pencil" });
        await wait(0.25);
      }

      if (live && (index + 1) % guides.length === 0) {
        await wait(1.1);

        if (live) {
          dispatch({ type: "clear-demo" });
        }
      }

      void step(index + 1);
    };

    aim.current = null;
    dispatch({ type: "clear-demo" });
    void step(0);

    return () => {
      live = false;

      for (const control of running) {
        control.stop();
      }

      animate(lift, 0, SETTLE);
    };
  }, [angle, body, from, glide, guides, lift, maxMarks, press, snap, speed, tip, touring, x, y]);

  useEffect(() => {
    const radians = (angle.get() * Math.PI) / 180;
    const grown = (body.length - cut.current) / 2;

    cut.current = body.length;
    x.set(x.get() + grown * Math.cos(radians));
    y.set(y.get() + grown * Math.sin(radians));
  }, [angle, body, x, y]);

  useEffect(() => {
    const [start] = guides;

    if (still && autoPlay && start) {
      const place = poseFor(start, body);

      x.jump(place.x);
      y.jump(place.y);
      angle.jump(place.angle);
      dispatch({
        marks: guides.map((guide) =>
          markFor(
            poseFor(guide, body),
            body,
            guide.edge,
            [0, snapAlong(guideLength(guide), guide.edge, "fine", body)],
            true,
          ),
        ),
        type: "stamp",
      });
    }
  }, [angle, autoPlay, body, guides, still, x, y]);

  useEffect(
    () => () => {
      window.clearTimeout(idle.current);
      window.clearTimeout(lowering.current);
    },
    [],
  );

  const values = useMemo(
    () => ({ angle, drawn, from, lift, press, tip, x, y }),
    [angle, drawn, from, lift, press, tip, x, y],
  );

  return {
    ...values,
    alongAt: (point: SheetPoint) => toRuler(pose(), point).x - body.zero,
    erase: (id: number) => {
      wake();
      dispatch({ id, type: "erase" });
    },
    grip: state.grip,
    hold: (held: boolean) => {
      busy.current = held;
    },
    keys,
    marks: state.marks,
    pencil,
    pencilState: state.pencil,
    said: state.said,
    slide,
    still,
    swing,
    tickAt: (edge: RulerEdge | null, along: number) =>
      edge ? snapAlong(along, edge, snap, body) : clamp(along, 0, body.centimetres),
    touring,
    undo: () => {
      wake();
      dispatch({ type: "undo" });
    },
    wake,
  };
};

export type Ruler = ReturnType<typeof useRuler>;
