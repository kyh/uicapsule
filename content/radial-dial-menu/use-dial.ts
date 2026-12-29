"use client";

import { useEffect, useReducer, useRef } from "react";
import type { KeyboardEvent, MouseEvent, PointerEvent } from "react";
import { useMotionValue, useSpring } from "motion/react";
import type { MotionValue } from "motion/react";

import type { DialSlot, Point } from "./dial-geometry";

import {
  headingOf,
  nearestSlot,
  neighbourSlot,
  polar,
  slotReach,
  turnBetween,
} from "./dial-geometry";

const FLICK_SECONDS = 0.09;
const DEAD_ZONE = 0.16;
const COLLAR = 0.74;
const HYSTERESIS = 5;
const DETENT_SLIP = 0.3;

export interface DialSpring {
  damping: number;
  stiffness: number;
}

type DialMode = "hint" | "idle" | "pull" | "turn";

interface DialState {
  aimed: number | null;
  mode: DialMode;
}

const reduceDial = (state: DialState, action: DialState) =>
  state.aimed === action.aimed && state.mode === action.mode ? state : action;

interface Session {
  aimed: DialSlot | null;
  angle: number;
  base: DialSlot | null;
  center: Point;
  last: Point & { time: number };
  mode: "idle" | "press" | "pull" | "turn";
  moved: boolean;
  origin: Point;
  pull: Point;
  radius: number;
  turned: number;
  velocity: Point;
}

const RESTING: Session = {
  aimed: null,
  angle: 0,
  base: null,
  center: { x: 0, y: 0 },
  last: { time: 0, x: 0, y: 0 },
  mode: "idle",
  moved: false,
  origin: { x: 0, y: 0 },
  pull: { x: 0, y: 0 },
  radius: 1,
  turned: 0,
  velocity: { x: 0, y: 0 },
};

const useSettled = (target: MotionValue<number>, spring: DialSpring, still: boolean) => {
  const sprung = useSpring(target, spring);

  return still ? target : sprung;
};

interface UseDialInput {
  committed: number;
  onCommit: (index: number) => void;
  onTap: () => void;
  slots: readonly DialSlot[];
  spring: DialSpring;
  still: boolean;
}

/**
 * The knob's mechanism. A pull leans it from wherever it was grabbed, a drag that starts on the
 * collar turns it, and both only ever move motion values: React hears about it when the slot it
 * points at changes.
 */
export const useDial = ({ committed, onCommit, onTap, slots, spring, still }: UseDialInput) => {
  const [state, dispatch] = useReducer(reduceDial, { aimed: null, mode: "idle" });
  const session = useRef<Session>({ ...RESTING });
  const leanX = useMotionValue(0);
  const leanY = useMotionValue(0);
  const turn = useMotionValue(0);
  const heading = useMotionValue(0);
  const reach = slotReach(slots);

  const point = (angle: number) => {
    heading.set(heading.get() + turnBetween(heading.get(), angle));
  };

  const aim = (slot: DialSlot | null, mode: DialMode, strength = 0) => {
    session.current.aimed = slot;
    dispatch({ aimed: slot?.index ?? null, mode });

    if (slot) {
      const lean = polar(slot.angle, strength);
      point(slot.angle);
      leanX.set(lean.x);
      leanY.set(lean.y);
    } else if (strength === 0) {
      leanX.set(0);
      leanY.set(0);
    }
  };

  const slotAt = (index: number) => slots.find((slot) => slot.index === index) ?? null;

  const settle = () => {
    Object.assign(session.current, { base: null, mode: "idle", turned: 0 });
    aim(null, "idle");

    const home = slotAt(committed);

    if (home) {
      point(home.angle);
    }
  };

  const pull = (vector: Point) => {
    const distance = Math.hypot(vector.x, vector.y);
    session.current.mode = "pull";
    session.current.pull = vector;

    if (distance < DEAD_ZONE) {
      aim(null, "pull", 1);
      leanX.set(vector.x);
      leanY.set(vector.y);

      return;
    }

    const angle = headingOf(vector);
    const held = session.current.aimed;
    const nearest = nearestSlot(slots, angle);
    const keeps = held !== null && Math.abs(turnBetween(angle, held.angle)) < reach + HYSTERESIS;
    const slot = keeps ? held : nearest;

    const target =
      slot && Math.abs(turnBetween(angle, slot.angle)) <= reach + (keeps ? HYSTERESIS : 0.01)
        ? slot
        : null;

    const stretch = 1 - Math.exp(-distance * 1.35);
    const drawn = target ? angle + turnBetween(angle, target.angle) * 0.55 : angle;
    const lean = polar(drawn, target ? stretch : stretch * 0.45);

    aim(target, "pull", 1);
    leanX.set(lean.x);
    leanY.set(lean.y);
  };

  const turnBy = (degrees: number) => {
    const { current } = session;

    const base =
      current.base ?? current.aimed ?? slotAt(committed) ?? nearestSlot(slots, current.angle);

    if (!base) {
      return;
    }

    current.mode = "turn";
    current.base = base;
    current.turned += degrees;

    const virtual = base.angle + current.turned;
    const held = current.aimed;
    const nearest = nearestSlot(slots, virtual) ?? base;

    const slot =
      held &&
      Math.abs(turnBetween(virtual, held.angle)) <
        Math.abs(turnBetween(virtual, nearest.angle)) + HYSTERESIS
        ? held
        : nearest;

    const slack = turnBetween(slot.angle, virtual);

    aim(slot, "turn", 0.42);
    turn.set(current.angle + current.turned - slack * (1 - DETENT_SLIP));
  };

  const release = () => {
    const slot = session.current.aimed;
    session.current.angle = Math.round(turn.get());
    turn.set(session.current.angle);
    settle();

    if (slot) {
      point(slot.angle);
      onCommit(slot.index);
    }
  };

  const step = (direction: number) => {
    const from = session.current.aimed ?? slotAt(committed);
    const slot = from ? neighbourSlot(slots, from, direction) : slots.at(direction > 0 ? 0 : -1);

    if (slot) {
      turn.set(turn.get() + (from ? turnBetween(from.angle, slot.angle) : direction * 45));
      session.current.angle = turn.get();
      aim(slot, "turn", 0.55);
    }
  };

  const hint = (index: number | null) => {
    if (session.current.mode === "idle") {
      const slot = index === null ? null : slotAt(index);

      if (slot) {
        aim(slot, "hint", 0.3);
      } else {
        settle();
      }
    }
  };

  const onPointerDown = (event: PointerEvent<HTMLElement>) => {
    if (event.button !== 0 || !event.isPrimary) {
      return;
    }

    event.currentTarget.setPointerCapture(event.pointerId);
    const seat = event.currentTarget.parentElement ?? event.currentTarget;
    const box = seat.getBoundingClientRect();
    const at = { x: event.clientX, y: event.clientY };
    const center = { x: box.left + box.width / 2, y: box.top + box.height / 2 };

    session.current = {
      ...RESTING,
      angle: turn.get(),
      center,
      last: { ...at, time: event.timeStamp },
      mode: "press",
      origin: at,
      radius: box.width / 2,
    };
    aim(null, "pull");
  };

  const onPointerMove = (event: PointerEvent<HTMLElement>) => {
    const { current } = session;

    if (current.mode === "idle" || !event.currentTarget.hasPointerCapture(event.pointerId)) {
      return;
    }

    const at = { x: event.clientX, y: event.clientY };
    const vector = { x: at.x - current.origin.x, y: at.y - current.origin.y };
    const elapsed = Math.max(1, event.timeStamp - current.last.time);
    const previous = current.last;

    const before = headingOf({
      x: previous.x - current.center.x,
      y: previous.y - current.center.y,
    });

    const after = headingOf({ x: at.x - current.center.x, y: at.y - current.center.y });

    if (!current.moved && Math.hypot(vector.x, vector.y) < 4) {
      return;
    }

    current.velocity = {
      x: ((at.x - previous.x) / elapsed) * 1000,
      y: ((at.y - previous.y) / elapsed) * 1000,
    };
    current.last = { ...at, time: event.timeStamp };

    if (!current.moved) {
      const arm = {
        x: current.origin.x - current.center.x,
        y: current.origin.y - current.center.y,
      };

      const bearing = turnBetween(headingOf(arm), headingOf(vector));
      const sideways = Math.abs(Math.abs(bearing) - 90) < 38;
      current.moved = true;
      current.mode =
        sideways && Math.hypot(arm.x, arm.y) > current.radius * COLLAR ? "turn" : "pull";
    }

    if (current.mode === "turn") {
      turnBy(turnBetween(before, after));
    } else {
      pull({ x: vector.x / current.radius, y: vector.y / current.radius });
    }
  };

  const onPointerUp = (event: PointerEvent<HTMLElement>) => {
    const { mode, pull: held, radius, velocity } = session.current;

    if (mode === "idle") {
      return;
    }

    if (mode === "pull" && event.timeStamp - session.current.last.time < 60) {
      const thrown = {
        x: held.x + (velocity.x * FLICK_SECONDS) / radius,
        y: held.y + (velocity.y * FLICK_SECONDS) / radius,
      };

      if (Math.hypot(thrown.x, thrown.y) > Math.hypot(held.x, held.y)) {
        pull(thrown);
      }
    }

    if (mode === "press") {
      settle();
    } else {
      release();
    }
  };

  const onClick = (event: MouseEvent<HTMLElement>) => {
    if (event.detail > 0 && session.current.moved) {
      session.current.moved = false;

      return;
    }

    const slot = session.current.aimed;

    if (slot && slot.index !== committed) {
      release();
    } else {
      settle();
      onTap();
    }
  };

  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      event.preventDefault();
      step(1);
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      event.preventDefault();
      step(-1);
    }
  };

  const cancel = () => {
    if (session.current.mode !== "idle" || session.current.aimed) {
      session.current.angle = turn.get();
      settle();
    }
  };

  const home = slotAt(committed)?.angle;

  useEffect(() => {
    if (home !== undefined && session.current.mode === "idle") {
      heading.set(heading.get() + turnBetween(heading.get(), home));
    }
  }, [heading, home]);

  return {
    commands: { cancel, hint, pull, release, turnBy },
    knobHandlers: {
      onBlur: cancel,
      onClick,
      onKeyDown,
      onLostPointerCapture: () => {
        if (session.current.mode !== "idle") {
          cancel();
        }
      },
      onPointerCancel: cancel,
      onPointerDown,
      onPointerMove,
      onPointerUp,
    },
    motion: {
      heading: useSettled(heading, { damping: 32, stiffness: 420 }, still),
      leanX: useSettled(leanX, spring, still),
      leanY: useSettled(leanY, spring, still),
      turn: useSettled(turn, { damping: 26, stiffness: 620 }, still),
    },
    state: { ...state, held: state.mode === "pull" || state.mode === "turn" },
  };
};

export type DialCommands = ReturnType<typeof useDial>["commands"];
