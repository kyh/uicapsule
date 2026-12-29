"use client";

import { useEffect, useEffectEvent, useId, useReducer, useRef } from "react";
import { motion, useTransform } from "motion/react";
import type { MotionValue } from "motion/react";

import { inked, MEASURE, penAt, PLATE } from "./nib";
import type { Glyph, MeasuredLine, PlacedLine, Script } from "./nib";

export const BLACKLETTER = "UnifrakturMaguntia";

const FAMILY = `${BLACKLETTER}, "Old English Text MT", "Goudy Text", serif`;
const FONT_PATIENCE = 900;
const WET = 5;
const CENTER = PLATE.width / 2;
const SPRING_LINE = 186;
const ARCHES = Array.from({ length: 17 }, (_, index) => 14 + index * 9);
const TICKS = Array.from({ length: 24 }, (_, index) => index * 15);

interface Measurement {
  isReady: boolean;
  lines: readonly MeasuredLine[];
}

const isLetter = (letter: string | undefined) => letter !== undefined && letter.trim() !== "";

const measure = (node: SVGTextElement) => {
  const text = node.textContent;

  const glyphs = Array.from({ length: node.getNumberOfChars() }, (_, index) => index)
    .filter((index) => isLetter(text[index]))
    .map((index) => {
      const { x } = node.getStartPositionOfChar(index);
      const glyph: Glyph = { width: node.getEndPositionOfChar(index).x - x, x };

      return glyph;
    });

  const line: MeasuredLine = { glyphs, text, width: node.getComputedTextLength() };

  return line;
};

const isFontLoaded = () =>
  [...document.fonts].some(
    ({ family, status }) => family.includes(BLACKLETTER) && status === "loaded",
  );

const merge = (state: Measurement, patch: Partial<Measurement>) => ({ ...state, ...patch });

/** Measures the name letter by letter, again once the blackletter arrives. */
export const useMeasuredName = (words: readonly string[]) => {
  const ruler = useRef<SVGSVGElement>(null);
  const [measurement, update] = useReducer(merge, { isReady: false, lines: [] });
  const key = words.join("\n");

  const read = useEffectEvent((isReady: boolean) => {
    const nodes = ruler.current?.querySelectorAll("text") ?? [];
    update({ lines: [...nodes].map((node) => measure(node)), ...(isReady && { isReady }) });
  });

  useEffect(() => {
    read(key !== "" && isFontLoaded());

    const handleLoad = () => {
      read(isFontLoaded());
    };

    const timer = setTimeout(() => {
      read(true);
    }, FONT_PATIENCE);

    document.fonts.addEventListener("loadingdone", handleLoad);

    return () => {
      clearTimeout(timer);
      document.fonts.removeEventListener("loadingdone", handleLoad);
    };
  }, [key]);

  const rulerElement = (
    <svg ref={ruler} aria-hidden className="pointer-events-none invisible absolute size-0">
      {words.map((word, index) => (
        <text
          key={`${index}-${word}`}
          fontFamily={FAMILY}
          fontSize={MEASURE}
          letterSpacing="-0.028em"
        >
          {word}
        </text>
      ))}
    </svg>
  );

  return { ...measurement, ruler: rulerElement };
};

export const Arches = ({ tone }: { tone: "ink" | "paper" }) => {
  const id = useId();
  const color = tone === "ink" ? "var(--blackletter-ink)" : "var(--blackletter-paper)";

  return (
    <g fill="none">
      <radialGradient
        id={id}
        gradientUnits="userSpaceOnUse"
        cx={CENTER}
        cy="92"
        r={tone === "ink" ? 260 : 168}
      >
        <stop offset="0.1" stopColor={color} stopOpacity={tone === "ink" ? 0.9 : 0.75} />
        <stop offset="1" stopColor={color} stopOpacity={tone === "ink" ? 0.2 : 0} />
      </radialGradient>
      {ARCHES.map((half) => (
        <path
          key={half}
          d={`M${CENTER - half} 290V${SPRING_LINE}A${half * 2} ${half * 2} 0 0 1 ${CENTER} ${SPRING_LINE - half * Math.sqrt(3)}A${half * 2} ${half * 2} 0 0 1 ${CENTER + half} ${SPRING_LINE}V290`}
          stroke={`url(#${id})`}
          strokeWidth={0.6 + (half % 4) * 0.28}
        />
      ))}
    </g>
  );
};

const Seal = () => (
  <g transform={`translate(${CENTER} 92)`} data-slot="blackletter-card-seal">
    <circle r="31" fill="#000" />
    <circle r="27" fill="var(--blackletter-paper)" />
    <g fill="none" stroke="#000">
      <circle r="23.5" strokeWidth="0.8" />
      <circle r="14.5" strokeWidth="1.2" />
      <path d="M-19.5 0H-10M10 0H19.5M0 -19.5V-10M0 10V19.5" strokeWidth="1.2" />
      {TICKS.map((angle) => (
        <path key={angle} d="M0 -23.5V-20.5" strokeWidth="0.8" transform={`rotate(${angle})`} />
      ))}
    </g>
    <path d="M-1.9 0.6A4 4 0 1 1 1.9 0.6L3.6 7.6H-3.6Z" fill="#000" />
  </g>
);

interface PenProps {
  script: Script;
  ink: MotionValue<number>;
  angle: number;
}

const Written = ({
  script,
  ink,
  angle,
  line,
  placed: { baseline, text },
}: PenProps & { line: number; placed: PlacedLine }) => {
  const id = useId();
  const dry = useTransform(() => inked(script, line, { angle, progress: ink.get() }));

  const fresh = useTransform(() =>
    ink.get() < 1 ? inked(script, line, { angle, progress: ink.get(), within: WET }) : "M0 0Z",
  );

  return (
    <>
      <clipPath id={`${id}-dry`}>
        <motion.path d={dry} />
      </clipPath>
      <clipPath id={`${id}-wet`}>
        <motion.path d={fresh} />
      </clipPath>
      <text
        x={CENTER}
        y={baseline}
        clipPath={`url(#${id}-dry)`}
        fill="var(--blackletter-paper)"
        stroke="#000"
        strokeWidth="5"
        paintOrder="stroke"
      >
        {text}
      </text>
      <text x={CENTER} y={baseline} clipPath={`url(#${id}-wet)`} fill="#fff">
        {text}
      </text>
    </>
  );
};

/** The black plate with the name reversed out of it. Both doors draw it and show one half each. */
export const Plate = ({ script, ink, angle }: PenProps) => {
  const x = useTransform(() => penAt(script, ink.get(), angle).x);
  const y = useTransform(() => penAt(script, ink.get(), angle).y);
  const pen = useTransform(ink, [0, 0.005, 0.985, 1], [0, 1, 1, 0]);

  return (
    <>
      <rect width={PLATE.width} height={PLATE.height} fill="#000" />
      <Arches tone="paper" />
      <Seal />
      <g
        fontFamily={FAMILY}
        fontSize={script.fontSize}
        letterSpacing="-0.028em"
        textAnchor="middle"
        strokeLinejoin="round"
      >
        {script.lines.map((placed, line) => (
          <Written
            key={placed.baseline}
            script={script}
            ink={ink}
            angle={angle}
            line={line}
            placed={placed}
          />
        ))}
      </g>
      <motion.g style={{ opacity: pen, x, y }}>
        <g transform={`rotate(${28 - angle * 0.2}) scale(${0.45 + script.pen / 27})`}>
          <path
            d="M-6 0 6 0C7 -12 14 -20 13 -34L9 -62H-9L-13 -34C-14 -20 -7 -12 -6 0Z"
            fill="#000"
            stroke="var(--blackletter-paper)"
            strokeWidth="1.4"
          />
          <path
            d="M0 0V-26M-13 -34H13M-9 -62V-150M9 -62V-150"
            fill="none"
            stroke="var(--blackletter-paper)"
          />
          <circle cy="-28.5" r="2.6" fill="var(--blackletter-paper)" />
        </g>
      </motion.g>
    </>
  );
};
