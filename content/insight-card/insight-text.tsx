import { Fragment } from "react";
import { motion, useTransform } from "motion/react";
import type { MotionValue } from "motion/react";
import { cn } from "cn";

import { shade } from "./palette";
import type { Shade } from "./palette";
import { SETTLE_SPAN } from "./reading";
import type { ReadWord } from "./reading";

const FLASH = 0.035;

export type Tone = "lit" | "plain" | "quiet";

const toneOf = (word: ReadWord, active: number | null) => {
  if (active === null) {
    return "plain";
  }

  return word.claims.includes(active) ? "lit" : "quiet";
};

interface WordProps {
  clock: MotionValue<number>;
  hue: number;
  isSettled: boolean;
  rest: Shade;
  tone: Tone;
  word: ReadWord;
}

const Word = ({ clock, hue, isSettled, rest, tone, word }: WordProps) => {
  const color = useTransform(
    clock,
    [word.from, word.from + FLASH, word.from + SETTLE_SPAN],
    [shade(hue, "dim"), shade(hue, "hot"), shade(hue, rest)],
  );

  return (
    <motion.span data-word={word.id} style={{ color }}>
      <span
        className={cn(
          isSettled && "transition-[color,opacity] duration-250 ease-out",
          tone === "quiet" && "opacity-45",
        )}
        style={{ color: tone === "lit" ? shade(hue, "title") : undefined }}
      >
        {word.text}
      </span>
    </motion.span>
  );
};

interface WordsProps {
  active?: number | null;
  clock: MotionValue<number>;
  hue: number;
  isSettled: boolean;
  rest: Shade;
  /** Overrides what the active claim would decide. */
  tone?: Tone;
  words: readonly ReadWord[];
}

export const Words = ({ active = null, clock, hue, isSettled, rest, tone, words }: WordsProps) =>
  words.map((word, index) => (
    <Fragment key={word.id}>
      {index > 0 && " "}
      <Word
        clock={clock}
        hue={hue}
        rest={rest}
        word={word}
        isSettled={isSettled}
        tone={tone ?? toneOf(word, active)}
      />
    </Fragment>
  ));
