import { useCallback, useEffect, useEffectEvent, useMemo, useRef } from "react";
import type { PointerEvent, RefObject } from "react";
import { useReducedMotion } from "motion/react";

import { createCardWorld, scaleOf } from "./card-physics";
import type { CardBody, CardForces, CardWorld, Point } from "./card-physics";

const FRAME = 1 / 60;
const FIRST_TOSS = 2.4;
const TOUR_REST = 7;
const TOSS_TIME = 0.5;

const paint = (element: HTMLElement, body: CardBody) => {
  element.style.transform = `translate3d(${(body.x - body.home.x).toFixed(2)}px, ${(body.y - body.home.y).toFixed(2)}px, 0) rotate(${body.angle.toFixed(4)}rad) scale(${scaleOf(body).toFixed(4)})`;
  element.style.setProperty("--lift", body.lift.toFixed(3));
  element.toggleAttribute("data-held", body.lift > 0.12);
};

const clearance = (from: Point, to: Point, middle: Point) => {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const along = ((middle.x - from.x) * dx + (middle.y - from.y) * dy) / (dx * dx + dy * dy || 1);
  const t = Math.min(1, Math.max(0, along));

  return Math.hypot(from.x + dx * t - middle.x, from.y + dy * t - middle.y);
};

const tossAtNeighbour = (world: CardWorld, turn: number, middle: Point) => {
  const bodies = [...world.bodies.values()];
  const from = bodies[turn % bodies.length];

  const others = from
    ? bodies
        .filter((body) => body !== from && clearance(from, body, middle) > middle.y * 0.4)
        .toSorted(
          (a, b) => Math.hypot(a.x - from.x, a.y - from.y) - Math.hypot(b.x - from.x, b.y - from.y),
        )
    : [];

  const target = turn % 2 === 0 ? others.at(-1) : others[0];

  if (from && target) {
    world.push(
      from.id,
      (target.x - from.x) / TOSS_TIME,
      (target.y - from.y) / TOSS_TIME - 60,
      turn % 2 === 0 ? 1.6 : -1.6,
    );
  }
};

export interface CardWorldSettings extends Omit<CardForces, "calm"> {
  autoToss: boolean;
  onKnock?: (id: string, strength: number) => void;
  revving: boolean;
  tossEvery: number;
}

const forcesOf = ({ bounce, drift, float, weight }: Omit<CardForces, "calm">, calm: boolean) =>
  ({ bounce, calm, drift, float, weight }) satisfies CardForces;

interface CardSpot {
  angle: number;
  element: HTMLElement;
  id: string;
  radius: number;
  start?: Partial<Point>;
}

export const useCardWorld = (
  stageRef: RefObject<HTMLElement | null>,
  { autoToss, onKnock, revving, tossEvery, ...tuning }: CardWorldSettings,
) => {
  const calm = useReducedMotion() ?? false;
  const spots = useRef(new Map<string, CardSpot>());
  const busyUntil = useRef(FIRST_TOSS);
  const clock = useRef(0);
  const turn = useRef(0);

  const world = useMemo(() => createCardWorld(), []);

  const measure = useCallback(() => {
    const stage = stageRef.current;

    if (stage) {
      world.resize(stage.clientWidth, stage.clientHeight);
    }

    for (const { angle, element, id, radius, start } of spots.current.values()) {
      const height = element.offsetHeight;
      const width = element.offsetWidth;

      const home = {
        angle,
        x: element.offsetLeft + width / 2,
        y: element.offsetTop + height / 2,
      };

      if (width === 0) {
        world.drop(id);
      } else {
        world.place(id, { ...home, height, radius: Math.min(radius, height / 2), width }, start);
      }
    }
  }, [stageRef, world]);

  const tick = useEffectEvent((seconds: number) => {
    clock.current += seconds;
    world.rev(revving ? 1 : 0);

    for (const { id, strength } of world.step(seconds, forcesOf(tuning, calm))) {
      onKnock?.(id, strength);
    }

    for (const { element, id } of spots.current.values()) {
      const body = world.bodies.get(id);

      if (body) {
        paint(element, body);
      }
    }

    const stage = stageRef.current;

    if (stage && autoToss && !calm && !revving && clock.current > busyUntil.current) {
      const typing = stage.contains(document.activeElement);

      if (!typing) {
        tossAtNeighbour(world, turn.current, {
          x: stage.clientWidth / 2,
          y: stage.clientHeight / 2,
        });
        turn.current += 1;
      }

      busyUntil.current = clock.current + tossEvery;
    }
  });

  useEffect(() => {
    const stage = stageRef.current;

    if (!stage) {
      return () => null;
    }

    const loop = { frame: 0, last: 0, visible: true };

    const run = (now: number) => {
      const seconds = loop.last === 0 ? FRAME : (now - loop.last) / 1000;
      loop.last = now;
      tick(Math.min(1 / 24, Math.max(0.001, seconds)));
      loop.frame = requestAnimationFrame(run);
    };

    const sync = () => {
      cancelAnimationFrame(loop.frame);
      loop.last = 0;

      if (loop.visible && !document.hidden) {
        loop.frame = requestAnimationFrame(run);
      }
    };

    const sizes = new ResizeObserver(measure);

    const views = new IntersectionObserver(([entry]) => {
      loop.visible = entry?.isIntersecting ?? true;
      sync();
    });

    sizes.observe(stage);
    views.observe(stage);
    document.addEventListener("visibilitychange", sync);
    measure();
    sync();

    return () => {
      cancelAnimationFrame(loop.frame);
      sizes.disconnect();
      views.disconnect();
      document.removeEventListener("visibilitychange", sync);
    };
  }, [measure, stageRef]);

  const register = useCallback(
    (spot: CardSpot) => {
      const sizes = new ResizeObserver(measure);
      spots.current.set(spot.id, spot);
      sizes.observe(spot.element);
      measure();

      return () => {
        sizes.disconnect();
        spots.current.delete(spot.id);
      };
    },
    [measure],
  );

  const touch = useCallback(() => {
    busyUntil.current = clock.current + TOUR_REST;
  }, []);

  const locate = useCallback(
    (event: PointerEvent) => {
      const box = stageRef.current?.getBoundingClientRect();

      return { x: event.clientX - (box?.left ?? 0), y: event.clientY - (box?.top ?? 0) };
    },
    [stageRef],
  );

  return { calm, locate, register, touch, world };
};

export type CardWorldHandle = ReturnType<typeof useCardWorld>;
