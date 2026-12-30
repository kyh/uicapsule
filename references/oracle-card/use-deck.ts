"use client";

import { useEffect, useEffectEvent, useReducer, useRef } from "react";
import { useReducedMotion } from "motion/react";

const FIRST_DRAW = 700;
const RESUME_DELAY = 7000;

export interface DeckOptions {
  /** Card on top of the deck at first. */
  defaultIndex?: number;
  /** Seconds each card stays up while the deck draws by itself; 0 leaves it face down until pressed. */
  autoDraw?: number;
  /** Called when someone draws a card; the deck drawing by itself stays quiet. */
  onDraw?: (index: number) => void;
}

interface DeckState {
  index: number;
  draws: number;
  isHeld: boolean;
}

const merge = (state: DeckState, patch: Partial<DeckState>) => ({ ...state, ...patch });

export const useDeck = (count: number, { defaultIndex = 0, autoDraw = 0, onDraw }: DeckOptions) => {
  const reduced = useReducedMotion() === true;

  const [state, update] = useReducer(merge, { draws: 0, index: defaultIndex, isHeld: false });

  const side = useRef(1);
  const resume = useRef<ReturnType<typeof setTimeout>>(undefined);
  const wrap = (index: number) => ((index % count) + count) % count;

  useEffect(
    () => () => {
      clearTimeout(resume.current);
    },
    [],
  );

  const turn = (step: number) => {
    const index = state.draws === 0 ? wrap(state.index) : wrap(state.index + step);
    side.current = step < 0 ? -1 : 1;
    update({ draws: state.draws + 1, index });

    return index;
  };

  const hold = () => {
    clearTimeout(resume.current);

    if (!state.isHeld) {
      update({ isHeld: true });
    }

    resume.current = setTimeout(() => {
      update({ isHeld: false });
    }, RESUME_DELAY);
  };

  const draw = (step = 1) => {
    hold();
    const index = turn(step);
    onDraw?.(index);
  };

  const drawItself = useEffectEvent(() => {
    if (!document.hidden) {
      turn(1);
    }
  });

  const isTouring = autoDraw > 0 && !state.isHeld && !(reduced && state.draws > 0);

  useEffect(() => {
    if (!isTouring) {
      return () => null;
    }

    const wait = state.draws === 0 ? FIRST_DRAW : autoDraw * 1000;
    const timer = setInterval(drawItself, wait);

    return () => {
      clearInterval(timer);
    };
  }, [autoDraw, isTouring, state.draws]);

  return { draw, draws: state.draws, hold, index: wrap(state.index), isTouring, side };
};
