"use client";

import { useCallback, useEffect, useMemo, useReducer, useRef } from "react";
import type { ComponentProps, MouseEvent } from "react";
import { Toolbar } from "@base-ui/react/toolbar";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { cn } from "cn";

import { ClawMarks, ClawScraps, CutPaperLetter } from "./cut-letter";
import type { ClawMark, LetterHit } from "./cut-letter";
import { cutWord } from "./cut-word";
import type { CutLetter } from "./cut-word";
import { CAP_HEIGHT } from "./glyphs";
import { CatPaw, ProwlingCat } from "./prowling-cat";
import { useProwlingCat } from "./use-prowling-cat";
import type { CatHit } from "./use-prowling-cat";

const MARKS_PER_LETTER = 3;
const SWING_RATE = 9.8;
const REACH = 9;

export interface CatLetteringProps {
  text?: string;
  letterColor?: string;
  catColor?: string;
  eyeColor?: string;
  nicks?: number;
  nickSize?: number;
  roughness?: number;
  wobble?: number;
  gap?: number;
  lineLength?: number;
  seed?: number;
  speed?: number;
  swing?: number;
  heal?: number;
  autoPlay?: boolean;
  onScratch?: (letter: string, index: number) => void;
}

interface State {
  catRow: number;
  hits: Record<string, LetterHit | undefined>;
  lifted: number | undefined;
  marks: ClawMark[];
  nextMark: number;
}

type Action =
  | { hit: CatHit; letter: CutLetter; swing: number; type: "hit" }
  | { id: number; type: "heal" }
  | { index: number | undefined; type: "lift" }
  | { row: number; type: "row" };

const INITIAL: State = { catRow: 0, hits: {}, lifted: undefined, marks: [], nextMark: 1 };

const reducer = (state: State, action: Action) => {
  switch (action.type) {
    case "hit": {
      const { hit, letter, swing } = action;
      const count = (state.hits[letter.id]?.count ?? 0) + 1;
      const force = hit.kind === "swat" ? 1 : 0.28;

      const hits = {
        ...state.hits,
        [letter.id]: { count, velocity: -hit.side * swing * SWING_RATE * force },
      };

      if (hit.kind === "swat") {
        return { ...state, hits } satisfies State;
      }

      const mark = {
        id: state.nextMark,
        lean: -hit.side * 15,
        letterId: letter.id,
        x: hit.point.x - letter.cx + letter.width / 2,
        y: hit.point.y - letter.top,
      };

      const siblings = state.marks.filter(({ letterId }) => letterId === letter.id);
      const oldest = siblings.length < MARKS_PER_LETTER ? undefined : siblings[0]?.id;

      return {
        ...state,
        hits,
        marks: [...state.marks.filter(({ id }) => id !== oldest), mark],
        nextMark: state.nextMark + 1,
      } satisfies State;
    }

    case "heal": {
      return {
        ...state,
        marks: state.marks.filter(({ id }) => id !== action.id),
      } satisfies State;
    }

    case "lift": {
      return { ...state, lifted: action.index } satisfies State;
    }

    case "row": {
      return { ...state, catRow: action.row } satisfies State;
    }

    default: {
      return state;
    }
  }
};

const AIR_SCRATCHES = [
  { delay: 0, dx: 104, dy: 46, x: 0.03, y: 0.8 },
  { delay: 1.5, dx: -98, dy: -44, x: 0.98, y: 0.33 },
  { delay: 2.5, dx: 92, dy: -30, x: 0.12, y: 0.2 },
  { delay: 0.7, dx: -96, dy: 28, x: 0.95, y: 0.93 },
];

const AirScratches = ({
  color,
  height,
  isStill,
  width,
}: {
  color: string;
  height: number;
  isStill: boolean;
  width: number;
}) => (
  <g fill="none" stroke={color} strokeWidth={2.4}>
    {AIR_SCRATCHES.map(({ delay, dx, dy, x, y }) => (
      <motion.path
        key={delay}
        animate={
          isStill
            ? { opacity: 0.35, pathLength: 1 }
            : { opacity: [0, 0.55, 0.55, 0], pathLength: [0, 1, 1, 1], pathOffset: [0, 0, 0.2, 1] }
        }
        d={`M${String(x * width)} ${String(y * height)}l${String(dx * 0.5)} ${String(dy * 0.42)}l${String(dx * 0.5)} ${String(dy * 0.58)}`}
        initial={{ opacity: 0, pathLength: 0 }}
        transition={{
          delay,
          duration: isStill ? 0 : 2.6,
          repeat: isStill ? 0 : Infinity,
          repeatDelay: 1.8,
          times: isStill ? undefined : [0, 0.3, 0.6, 1],
        }}
      />
    ))}
  </g>
);

const HealTimer = ({
  id,
  onHeal,
  seconds,
}: {
  id: number;
  onHeal: (id: number) => void;
  seconds: number;
}) => {
  useEffect(() => {
    const timer = setTimeout(() => {
      onHeal(id);
    }, seconds * 1000);

    return () => {
      clearTimeout(timer);
    };
  }, [id, onHeal, seconds]);

  return null;
};

const percent = (value: number, total: number) => `${String((value / total) * 100)}%`;

export const CatLettering = ({
  text = "Prowl",
  letterColor = "#ffb7b2",
  catColor = "#0f0a0d",
  eyeColor = "#ffb300",
  nicks = 2,
  nickSize = 1,
  roughness = 1,
  wobble = 1,
  gap = 13,
  lineLength = 9,
  seed = 19,
  speed = 1,
  swing = 20,
  heal = 12,
  autoPlay = true,
  onScratch,
  className,
  ...props
}: CatLetteringProps & Omit<ComponentProps<"div">, keyof CatLetteringProps>) => {
  const isStill = useReducedMotion() ?? false;
  const stageRef = useRef<SVGSVGElement>(null);
  const [state, dispatch] = useReducer(reducer, INITIAL);

  const word = useMemo(
    () => cutWord({ gap, lineLength, nickSize, nicks, roughness, seed, text, wobble }),
    [gap, lineLength, nickSize, nicks, roughness, seed, text, wobble],
  );

  const handleHit = useCallback(
    (hit: CatHit) => {
      const letter = word.letters[hit.index];

      if (letter) {
        dispatch({ hit, letter, swing: isStill ? 0 : swing, type: "hit" });
      }
    },
    [isStill, swing, word.letters],
  );

  const handleRow = useCallback((row: number) => {
    dispatch({ row, type: "row" });
  }, []);

  const handleHeal = useCallback((id: number) => {
    dispatch({ id, type: "heal" });
  }, []);

  const { pose, request, toStage } = useProwlingCat({
    autoPlay,
    isStill,
    onHit: handleHit,
    onRow: handleRow,
    speed,
    stageRef,
    word,
  });

  const swat = ({ cx, index, top }: CutLetter) => {
    if (!isStill) {
      request({ index, kind: "swat", point: { x: cx, y: top } });
    }
  };

  const scratch = (letter: CutLetter, event: MouseEvent) => {
    const { char, cx, index, top, width } = letter;
    const pressed = event.detail > 0 ? toStage(event.clientX, event.clientY) : undefined;

    const point = {
      x: Math.min(cx + width * 0.32, Math.max(cx - width * 0.32, pressed?.x ?? cx)),
      y: Math.min(top + 128, Math.max(top + 16, (pressed?.y ?? top + 86) - 34)),
    };

    if (isStill) {
      handleHit({ index, kind: "scratch", point, side: 1 });
    } else {
      request({ index, kind: "scratch", point });
    }

    onScratch?.(char, index);
  };

  const catRow = Math.min(state.catRow, word.rows.length - 1);
  const colors = { cat: catColor, eyes: eyeColor, paper: letterColor };

  return (
    <div
      {...props}
      data-slot="cat-lettering"
      className={cn(
        "@container-size relative flex h-96 w-full items-center justify-center select-none",
        className,
      )}
    >
      <span className="sr-only">{text}</span>
      <div
        className="relative"
        style={{
          aspectRatio: `${String(word.width)} / ${String(word.height)}`,
          width: `min(100cqw, ${String((100 * word.width) / word.height)}cqh)`,
        }}
      >
        <svg
          ref={stageRef}
          aria-hidden
          className="absolute inset-0 size-full overflow-visible"
          viewBox={`0 0 ${String(word.width)} ${String(word.height)}`}
        >
          <AirScratches
            color={catColor}
            height={word.height}
            isStill={isStill}
            width={word.width}
          />
          {word.rows.map(({ top }, row) => (
            <g key={top}>
              {row === catRow ? <ProwlingCat {...colors} pose={pose} /> : null}
              {word.letters
                .filter((letter) => letter.row === row)
                .map((letter) => (
                  <CutPaperLetter
                    key={letter.id}
                    hit={state.hits[letter.id]}
                    isLifted={state.lifted === letter.index}
                    isStill={isStill}
                    letter={letter}
                    paper={letterColor}
                    stripe={catColor}
                  >
                    <AnimatePresence>
                      {state.marks
                        .filter(({ letterId }) => letterId === letter.id)
                        .map((mark) => (
                          <ClawMarks key={mark.id} mark={mark} stripe={catColor} />
                        ))}
                    </AnimatePresence>
                  </CutPaperLetter>
                ))}
            </g>
          ))}
          {isStill
            ? null
            : state.marks.map((mark) => {
                const letter = word.letters.find(({ id }) => id === mark.letterId);

                return letter ? (
                  <g
                    key={mark.id}
                    transform={`translate(${String(letter.cx - letter.width / 2 + mark.x)} ${String(letter.top + mark.y)})`}
                  >
                    <ClawScraps mark={mark} paper={letterColor} />
                  </g>
                ) : null;
              })}
          <CatPaw cat={catColor} paper={letterColor} pose={pose} />
        </svg>
        <Toolbar.Root aria-label={`Letters of ${text}`} className="absolute inset-0">
          {word.letters.map((letter) => (
            <Toolbar.Button
              key={letter.id}
              aria-label={`Scratch the ${letter.char}`}
              data-slot="cat-lettering-key"
              className="absolute cursor-pointer rounded-md outline-0 focus-visible:outline-3"
              style={{
                height: percent(CAP_HEIGHT, word.height),
                left: percent(letter.cx - letter.width / 2 - REACH, word.width),
                outlineColor: eyeColor,
                top: percent(letter.top, word.height),
                width: percent(letter.width + REACH * 2, word.width),
              }}
              onBlur={() => {
                dispatch({ index: undefined, type: "lift" });
              }}
              onClick={(event) => {
                scratch(letter, event);
              }}
              onFocus={(event) => {
                if (event.currentTarget.matches(":focus-visible")) {
                  dispatch({ index: letter.index, type: "lift" });
                  swat(letter);
                }
              }}
              onPointerEnter={(event) => {
                if (event.pointerType !== "touch") {
                  dispatch({ index: letter.index, type: "lift" });
                  swat(letter);
                }
              }}
              onPointerLeave={() => {
                dispatch({ index: undefined, type: "lift" });
              }}
            />
          ))}
        </Toolbar.Root>
      </div>
      {state.marks.map(({ id }) => (
        <HealTimer key={id} id={id} seconds={heal} onHeal={handleHeal} />
      ))}
    </div>
  );
};
