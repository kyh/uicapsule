import { useCallback, useEffect, useRef } from "react";
import type { RefObject } from "react";
import { useAnimationFrame, useMotionValue } from "motion/react";

import { advanceCat, createCat, poseCat, requestTask, settleCat } from "./cat-rig";
import type { CatTask } from "./cat-rig";
import type { Point } from "./cut-paper";
import type { cutWord } from "./cut-word";

const MAX_STEP = 1 / 30;
const IDLE_SECONDS = 4.5;

export interface CatHit {
  index: number;
  kind: CatTask["kind"];
  point: Point;
  side: number;
}

interface ProwlOptions {
  autoPlay: boolean;
  isStill: boolean;
  onHit: (hit: CatHit) => void;
  onRow: (row: number) => void;
  speed: number;
  stageRef: RefObject<SVGSVGElement | null>;
  word: ReturnType<typeof cutWord>;
}

const dreamTask = ({ letters }: ProwlOptions["word"]) => {
  const letter = letters[Math.floor(Math.random() * letters.length)];

  return (
    letter && {
      index: letter.index,
      kind: Math.random() < 0.4 ? ("scratch" as const) : ("swat" as const),
      point: {
        x: letter.cx + (Math.random() - 0.5) * letter.width * 0.4,
        y: letter.top + 44 + Math.random() * 40,
      },
    }
  );
};

export const useProwlingCat = ({
  autoPlay,
  isStill,
  onHit,
  onRow,
  speed,
  stageRef,
  word,
}: ProwlOptions) => {
  const cat = useRef(createCat(word.rows));
  const pointer = useRef<Point | undefined>(undefined);
  const idle = useRef(IDLE_SECONDS);
  const nextDream = useRef(1.4);
  const pose = useMotionValue(poseCat(createCat(word.rows)));

  const toStage = useCallback(
    (clientX: number, clientY: number) => {
      const rect = stageRef.current?.getBoundingClientRect();

      return rect && rect.width > 0
        ? {
            x: ((clientX - rect.left) / rect.width) * word.width,
            y: ((clientY - rect.top) / rect.height) * word.height,
          }
        : undefined;
    },
    [stageRef, word.height, word.width],
  );

  useEffect(() => {
    const track = (event: PointerEvent) => {
      pointer.current = toStage(event.clientX, event.clientY);
      idle.current = 0;
    };

    const forget = () => {
      pointer.current = undefined;
    };

    window.addEventListener("pointermove", track);
    window.addEventListener("pointerdown", track);
    document.documentElement.addEventListener("pointerleave", forget);

    return () => {
      window.removeEventListener("pointermove", track);
      window.removeEventListener("pointerdown", track);
      document.documentElement.removeEventListener("pointerleave", forget);
    };
  }, [toStage]);

  useEffect(() => {
    cat.current = settleCat(cat.current, word.rows);
    onRow(cat.current.row);
  }, [onRow, word.rows]);

  useAnimationFrame((_, delta) => {
    const dt = Math.min(delta / 1000, MAX_STEP);
    const { row } = cat.current;

    idle.current += dt;

    if (idle.current > IDLE_SECONDS) {
      pointer.current = undefined;
      nextDream.current -= dt;
    }

    if (autoPlay && !isStill && nextDream.current < 0) {
      const task = dreamTask(word);

      nextDream.current = 3.4 + Math.random() * 2;
      cat.current = task ? requestTask(cat.current, task) : cat.current;
    }

    const { cat: moved, landed } = advanceCat(
      cat.current,
      { isStill, letters: word.letters, pointer: pointer.current, rows: word.rows, speed },
      dt,
    );

    cat.current = moved;
    pose.set(poseCat(moved));

    if (moved.row !== row) {
      onRow(moved.row);
    }

    if (landed) {
      onHit({
        index: landed.task.index,
        kind: landed.task.kind,
        point: landed.task.point,
        side: landed.side,
      });
    }
  });

  const request = useCallback((task: CatTask) => {
    idle.current = 0;
    cat.current = requestTask(cat.current, task);
  }, []);

  return { pose, request, toStage };
};
