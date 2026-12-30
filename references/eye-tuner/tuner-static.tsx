import { useRef } from "react";
import { motion, useAnimationFrame, useMotionValue } from "motion/react";

import type { TunerStation } from "./tuner-dial";
import { clamp, mix, onArch, signalAt, smooth } from "./tuner-dial";
import type { Tuner } from "./use-tuner";

const KANA =
  "あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわん";

interface Speck {
  ink: "blue" | "red";
  kana: string;
  phase: number;
  size: number;
  x: number;
  y: number;
}

const SPECKS: readonly Speck[] = [
  { ink: "red", kana: "き", phase: 0, size: 18, x: 341, y: 64 },
  { ink: "blue", kana: "の", phase: 1.9, size: 18, x: 69, y: 388 },
  { ink: "red", kana: "み", phase: 3.7, size: 18, x: 311, y: 289 },
  { ink: "blue", kana: "ら", phase: 5.1, size: 14, x: 118, y: 62 },
  { ink: "red", kana: "ゆ", phase: 2.6, size: 14, x: 92, y: 306 },
  { ink: "blue", kana: "そ", phase: 4.4, size: 14, x: 334, y: 404 },
  { ink: "red", kana: "れ", phase: 0.8, size: 13, x: 32, y: 198 },
  { ink: "blue", kana: "ひ", phase: 3.1, size: 13, x: 262, y: 44 },
  { ink: "blue", kana: "ぬ", phase: 5.8, size: 13, x: 376, y: 214 },
  { ink: "red", kana: "も", phase: 1.2, size: 13, x: 44, y: 470 },
];

const WORD_RADIUS = 78;
const WORD_SIZE = 27;
const WORD_STEP = 25;

const slotFor = (index: number, count: number) => {
  const degrees = -90 + (index - (count - 1) / 2) * WORD_STEP;

  return { ...onArch(degrees, WORD_RADIUS), turn: (degrees + 90) * 0.4 };
};

const Glyph = ({
  capture,
  drift,
  index,
  speck,
  stations,
  tuner,
}: {
  capture: number;
  drift: number;
  index: number;
  speck: Speck;
  stations: readonly TunerStation[];
  tuner: Tuner;
}) => {
  const { frequency, still } = tuner;
  const transform = useMotionValue(`translate(${String(speck.x)}px, ${String(speck.y)}px)`);
  const opacity = useMotionValue(1);
  const kana = useMotionValue(speck.kana);
  const pull = useRef({ at: 0, speed: 0 });
  const held = useRef<TunerStation | null>(null);
  const change = useRef(1.4 + speck.phase * 0.5);

  useAnimationFrame((time, delta) => {
    const seconds = (time / 1000) * drift;
    const step = Math.min(delta, 40) / 1000;
    const { station, strength } = signalAt(frequency.get(), stations, capture);
    const { current } = pull;

    if (current.at < 0.06) {
      held.current = station;
    }

    const glyphs = held.current?.word.match(/./gu) ?? [];
    const letter = glyphs[index];

    const wanted =
      held.current === station ? clamp((strength - 0.12 - index * 0.05) / 0.6, 0, 1) : 0;

    if (still) {
      current.at = wanted > 0.5 ? 1 : 0;
    } else {
      current.speed += ((wanted - current.at) * 150 - current.speed * 19) * step;
      current.at += current.speed * step;
    }

    const loose = still ? 0 : 1;

    const from = {
      turn: Math.sin(seconds * 0.7 + speck.phase * 2) * 16 * loose,
      x: speck.x + Math.sin(seconds * 0.55 + speck.phase) * 11 * loose,
      y: speck.y + Math.cos(seconds * 0.43 + speck.phase * 1.7) * 9 * loose,
    };

    if (letter === undefined) {
      const quiet = 1 - smooth(current.at) * 0.7;

      transform.set(
        `translate(${from.x.toFixed(2)}px, ${from.y.toFixed(2)}px) rotate(${from.turn.toFixed(2)}deg)`,
      );
      opacity.set((speck.size > 16 ? 1 : 0.6) * quiet);
    } else {
      const to = slotFor(index, glyphs.length);
      const { at } = current;
      const bow = Math.sin(Math.PI * clamp(at, 0, 1)) * 26 * (index % 2 === 0 ? 1 : -1);
      const size = mix(1, WORD_SIZE / speck.size, at);

      transform.set(
        `translate(${mix(from.x, to.x, at).toFixed(2)}px, ${(mix(from.y, to.y, at) + bow).toFixed(2)}px) rotate(${mix(from.turn, to.turn, at).toFixed(2)}deg) scale(${size.toFixed(3)})`,
      );
      opacity.set(speck.size > 16 ? 1 : mix(0.6, 1, clamp(at, 0, 1)));
    }

    if (letter !== undefined && current.at > 0.45) {
      kana.set(letter);
    } else if (!still && seconds > change.current) {
      change.current = seconds + 0.5 + Math.random() * 2.2;
      kana.set(KANA[Math.floor(Math.random() * KANA.length)] ?? speck.kana);
    }
  });

  return (
    <motion.text
      dominantBaseline="central"
      textAnchor="middle"
      fontSize={speck.size}
      className={speck.ink === "red" ? "fill-(--tuner-red)" : "fill-(--tuner-blue)"}
      style={{ opacity, originX: "0px", originY: "0px", transform, transformBox: "view-box" }}
    >
      {kana}
    </motion.text>
  );
};

/** Loose kana adrift on the page; near a station the first few fly in and spell its word. */
export const TunerStatic = ({
  capture,
  count = 7,
  drift = 1,
  stations,
  tuner,
}: {
  capture: number;
  count?: number;
  drift?: number;
  stations: readonly TunerStation[];
  tuner: Tuner;
}) => (
  <g data-slot="eye-tuner-static" className="stroke-none font-[Zen_Maru_Gothic] font-bold">
    {SPECKS.slice(0, clamp(count, 4, SPECKS.length)).map((speck, index) => (
      <Glyph
        key={speck.kana}
        capture={capture}
        drift={drift}
        index={index}
        speck={speck}
        stations={stations}
        tuner={tuner}
      />
    ))}
  </g>
);
