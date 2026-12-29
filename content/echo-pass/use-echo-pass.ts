import { useCallback, useEffect, useReducer, useRef } from "react";
import type { RefObject } from "react";
import { useAnimationFrame, useMotionValue, useReducedMotion } from "motion/react";

import { createLanyard, LANYARD_STEP, traceStrap } from "./lanyard";
import type { Lanyard, LanyardForces, Point } from "./lanyard";
import { layOutStage, PASS } from "./stage-layout";
import type { StageLayout } from "./stage-layout";

const MAX_STEPS = 14;
const YAW_SPRING = 40;
const YAW_DAMPING = 2.7;
const LEAN = 34;
const HAND_TIME = 0.62;
const HAND_LINGER = 0.4;
const IDLE_BEFORE_TOUR = 6500;

const TOUR = [
  { act: "tap", rest: 6200 },
  { act: "flip", rest: 3400 },
  { act: "flip", rest: 2600 },
  { act: "swing", rest: 4200 },
] as const;

const clamp = (value: number, limit: number) => Math.min(limit, Math.max(-limit, value));

const easeInOut = (at: number) => (at < 0.5 ? 4 * at ** 3 : 1 - (2 - 2 * at) ** 3 / 2);

interface PassState {
  hasAccess: boolean;
  isFlipped: boolean;
  layout: StageLayout | null;
}

type PassEvent =
  | { type: "measured"; layout: StageLayout }
  | { type: "granted" }
  | { type: "expired" }
  | { type: "flipped" };

const reduce = (state: PassState, event: PassEvent) => {
  if (event.type === "measured") {
    return { ...state, layout: event.layout };
  }

  if (event.type === "flipped") {
    return { ...state, isFlipped: !state.isFlipped };
  }

  return { ...state, hasAccess: event.type === "granted" };
};

const measureGap = (lanyard: Lanyard, reader: Point) => {
  const { drop, width } = lanyard.layout;
  const local = lanyard.toLocal(reader);
  const top = (drop * PASS.hang) / (PASS.height + PASS.hang);

  const nearest = {
    x: clamp(local.x, width / 2),
    y: Math.min(drop, Math.max(top, local.y)),
  };

  return {
    gap: Math.hypot(local.x - nearest.x, local.y - nearest.y),
    nearest: lanyard.place(nearest),
  };
};

export interface EchoPassOptions extends Partial<LanyardForces> {
  /** Scale of the pass and reader within the stage. */
  size?: number;
  /** Seconds the reader stays open. */
  hold?: number;
  /** Taps, flips and swings by itself until someone touches it. */
  autoPlay?: boolean;
  onAccess?: () => void;
}

export const useEchoPass = (
  stage: RefObject<HTMLElement | null>,
  {
    autoPlay = false,
    breeze = 60,
    damping = 0.7,
    gravity = 5200,
    hold = 3.2,
    onAccess,
    size = 1,
  }: EchoPassOptions,
) => {
  const [{ hasAccess, isFlipped, layout }, dispatch] = useReducer(reduce, {
    hasAccess: false,
    isFlipped: false,
    layout: null,
  });

  const reduced = useReducedMotion() === true;
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const rotate = useMotionValue(0);
  const yaw = useMotionValue(0);
  const pitch = useMotionValue(0);
  const lean = useMotionValue(0);
  const leftStrap = useMotionValue("");
  const rightStrap = useMotionValue("");

  const lanyardRef = useRef<Lanyard>(null);
  const handRef = useRef<{ from: Point; to: Point; time: number }>(null);
  const spin = useRef({ faces: 0, speed: 0 });
  const isArmed = useRef(true);
  const owed = useRef(0);
  const touchedAt = useRef(Number.NEGATIVE_INFINITY);

  useEffect(() => {
    const element = stage.current;

    if (!element) {
      return () => null;
    }

    const observer = new ResizeObserver(([entry]) => {
      if (!entry || entry.contentRect.width === 0) {
        return;
      }

      const { height, width } = entry.contentRect;
      const next = layOutStage(width, height, size);
      const isFirst = lanyardRef.current === null;
      const lanyard = createLanyard(next.lanyard);

      if (isFirst && !reduced) {
        lanyard.push(-next.lanyard.drop * 0.6, 0);
      }

      handRef.current = null;
      lanyardRef.current = lanyard;
      dispatch({ layout: next, type: "measured" });
    });

    observer.observe(element);

    return () => {
      observer.disconnect();
    };
  }, [reduced, size, stage]);

  useEffect(() => {
    if (!hasAccess) {
      return () => null;
    }

    const timer = setTimeout(() => {
      dispatch({ type: "expired" });
    }, hold * 1000);

    return () => {
      clearTimeout(timer);
    };
  }, [hasAccess, hold]);

  const moveHand = (lanyard: Lanyard, seconds: number) => {
    const hand = handRef.current;

    if (!hand) {
      return;
    }

    hand.time += seconds;
    const along = easeInOut(Math.min(1, hand.time / HAND_TIME));

    lanyard.moveTo({
      x: hand.from.x + (hand.to.x - hand.from.x) * along,
      y: hand.from.y + (hand.to.y - hand.from.y) * along,
    });

    if (hand.time > HAND_TIME + HAND_LINGER) {
      handRef.current = null;
      lanyard.letGo();
    }
  };

  const turn = (speedX: number, seconds: number) => {
    const face = spin.current.faces * 180;

    if (reduced) {
      yaw.set(face);

      return;
    }

    const target = face + clamp(speedX * 0.02, LEAN);
    const force = (target - yaw.get()) * YAW_SPRING - spin.current.speed * YAW_DAMPING;
    spin.current.speed += force * seconds;
    yaw.set(yaw.get() + spin.current.speed * seconds);
  };

  const checkReader = (lanyard: Lanyard, reader: StageLayout["reader"]) => {
    const { gap } = measureGap(lanyard, reader);

    if (gap > reader.width * 0.6) {
      isArmed.current = true;
    } else if (gap < reader.width * 0.14 && isArmed.current) {
      isArmed.current = false;
      spin.current.speed += reduced ? 0 : 130;
      dispatch({ type: "granted" });
      onAccess?.();
    }
  };

  useAnimationFrame((_, delta) => {
    const lanyard = lanyardRef.current;

    if (!lanyard || !layout) {
      return;
    }

    owed.current = Math.min(owed.current + delta / 1000, MAX_STEPS * LANYARD_STEP);
    const seconds = owed.current;

    moveHand(lanyard, seconds);

    const forces = reduced
      ? { breeze: 0, damping: 9, gravity }
      : { breeze: lanyard.isHeld() ? 0 : breeze, damping, gravity };

    while (owed.current >= LANYARD_STEP) {
      lanyard.step(forces);
      owed.current -= LANYARD_STEP;
    }

    const body = lanyard.read();
    turn(body.speedX, seconds - owed.current);
    x.set(body.x);
    y.set(body.y);
    rotate.set((body.angle * 180) / Math.PI);
    pitch.set(reduced ? 0 : pitch.get() * 0.9 + clamp(body.speedY * -0.012, 14) * 0.1);
    lean.set(yaw.get() - spin.current.faces * 180);

    const [left, right] = lanyard.straps;
    leftStrap.set(left ? traceStrap(left) : "");
    rightStrap.set(right ? traceStrap(right) : "");
    checkReader(lanyard, layout.reader);
  });

  const reach = useCallback(() => {
    const lanyard = lanyardRef.current;

    if (!lanyard || !layout) {
      return;
    }

    const { reader } = layout;
    const { drop, width } = lanyard.layout;
    const from = lanyard.place({ x: width * 0.3, y: drop * 0.55 });
    const { nearest } = measureGap(lanyard, reader);
    const aheadX = reader.x - nearest.x;
    const aheadY = reader.y - nearest.y;
    const over = 1 + (reader.width * 0.25) / (Math.hypot(aheadX, aheadY) || 1);
    lanyard.grab(from);
    handRef.current = {
      from,
      time: 0,
      to: { x: from.x + aheadX * over, y: from.y + aheadY * over },
    };
  }, [layout]);

  const flip = useCallback(() => {
    spin.current.faces += 1;
    lanyardRef.current?.push(reduced ? 0 : 160, 0);
    dispatch({ type: "flipped" });
  }, [reduced]);

  const swing = useCallback((force: number) => {
    lanyardRef.current?.push(force * lanyardRef.current.layout.drop, 0);
  }, []);

  const yieldTour = useCallback(() => {
    touchedAt.current = performance.now();
  }, []);

  useEffect(() => {
    if (!autoPlay || reduced) {
      return () => null;
    }

    let timer = 0;
    let index = 0;

    const run = () => {
      const quiet = performance.now() - touchedAt.current;

      if (quiet < IDLE_BEFORE_TOUR) {
        timer = window.setTimeout(run, IDLE_BEFORE_TOUR - quiet);

        return;
      }

      const { act, rest } = TOUR[index % TOUR.length] ?? TOUR[0];
      index += 1;

      if (act === "tap") {
        reach();
      } else if (act === "flip") {
        flip();
      } else {
        swing(-1.6);
      }

      timer = window.setTimeout(run, rest);
    };

    timer = window.setTimeout(run, 2600);

    return () => {
      clearTimeout(timer);
    };
  }, [autoPlay, flip, reach, reduced, swing]);

  const toStage = (clientX: number, clientY: number) => {
    const box = stage.current?.getBoundingClientRect();

    return { x: clientX - (box?.left ?? 0), y: clientY - (box?.top ?? 0) };
  };

  return {
    flip,
    grab: (clientX: number, clientY: number) => {
      handRef.current = null;
      yieldTour();
      lanyardRef.current?.grab(toStage(clientX, clientY));
    },
    hasAccess,
    isFlipped,
    layout,
    lean,
    leftStrap,
    letGo: () => {
      yieldTour();
      lanyardRef.current?.letGo();
    },
    move: (clientX: number, clientY: number) => {
      yieldTour();
      lanyardRef.current?.moveTo(toStage(clientX, clientY));
    },
    pitch,
    reach,
    reduced,
    rightStrap,
    rotate,
    swing,
    x,
    y,
    yaw,
    yieldTour,
  };
};
