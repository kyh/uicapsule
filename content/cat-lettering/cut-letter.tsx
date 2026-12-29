"use client";

import { useEffect, useId } from "react";
import type { ReactNode } from "react";
import { animate, motion, useMotionValue, useSpring, useTransform } from "motion/react";

import { createRandom, cutPath } from "./cut-paper";
import type { CutLetter } from "./cut-word";

const PIVOT = { transformBox: "view-box", transformOrigin: "0px 0px" } as const;
const SWING = { damping: 3.2, stiffness: 92, type: "spring" } as const;

const CLAWS = [
  { delay: 0, length: 78, x: -27 },
  { delay: 0.02, length: 100, x: -9 },
  { delay: 0.03, length: 94, x: 10 },
  { delay: 0.06, length: 66, x: 27 },
];

const SCRAPS = [0, 1, 2, 3, 4];

export interface ClawMark {
  id: number;
  lean: number;
  letterId: string;
  x: number;
  y: number;
}

export interface LetterHit {
  count: number;
  velocity: number;
}

interface CutLetterProps {
  children?: ReactNode;
  hit: LetterHit | undefined;
  isLifted: boolean;
  isStill: boolean;
  letter: CutLetter;
  paper: string;
  stripe: string;
}

const clawPath = (length: number, seed: number) =>
  cutPath(
    `M-2 0 L2 0 L5 ${String(length * 0.42)} L1 ${String(length)} L-4 ${String(length * 0.5)} Z`,
    0.55,
    seed,
  );

export const ClawMarks = ({ mark, stripe }: { mark: ClawMark; stripe: string }) => (
  <motion.g
    animate={{ opacity: 1 }}
    exit={{ opacity: 0, transition: { duration: 0.8 } }}
    initial={{ opacity: 1 }}
  >
    <g transform={`translate(${String(mark.x)} ${String(mark.y)}) rotate(${String(mark.lean)})`}>
      {CLAWS.map(({ delay, length, x }, claw) => (
        <g key={x} transform={`translate(${String(x)} ${String(Math.abs(x) * 0.3)})`}>
          <motion.path
            animate={{ transform: "scaleY(1)" }}
            d={clawPath(length, mark.id * 5 + claw)}
            fill={stripe}
            initial={{ transform: "scaleY(0)" }}
            style={PIVOT}
            transition={{ delay, duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
          />
        </g>
      ))}
    </g>
  </motion.g>
);

export const ClawScraps = ({ mark, paper }: { mark: ClawMark; paper: string }) => {
  const random = createRandom(mark.id * 17 + 3);

  return SCRAPS.map((scrap) => {
    const size = 6 + random() * 8;
    const x = (random() - 0.5) * 60;
    const y = 20 + random() * 60;
    const drift = (random() - 0.5) * 90;
    const fall = 170 + random() * 90;
    const spin = (random() - 0.5) * 620;

    return (
      <motion.path
        key={scrap}
        animate={{
          opacity: [1, 1, 0],
          transform: `translate(${String(x + drift)}px,${String(y + fall)}px) rotate(${String(spin)}deg)`,
        }}
        d={`M${String(-size)} ${String(size * 0.5)}L${String(size * 0.3)} ${String(-size * 0.7)}L${String(size)} ${String(size * 0.6)}Z`}
        fill={paper}
        initial={{
          opacity: 1,
          transform: `translate(${String(x)}px,${String(y)}px) rotate(0deg)`,
        }}
        style={PIVOT}
        transition={{
          delay: 0.05 + scrap * 0.03,
          duration: 0.95,
          ease: [0.5, 0, 0.9, 0.6],
          opacity: { delay: 0.05, duration: 1, times: [0, 0.75, 1] },
        }}
      />
    );
  });
};

export const CutPaperLetter = ({
  children,
  hit,
  isLifted,
  isStill,
  letter,
  paper,
  stripe,
}: CutLetterProps) => {
  const clipId = useId();
  const swing = useMotionValue(0);
  const lift = useSpring(1, { damping: 16, stiffness: 420 });

  const transform = useTransform(
    () => `rotate(${String(swing.get())}deg) scale(${String(lift.get())})`,
  );

  const count = hit?.count ?? 0;
  const velocity = hit?.velocity ?? 0;

  useEffect(() => {
    if (count > 0) {
      void animate(swing, 0, { ...SWING, velocity: swing.getVelocity() * 0.3 + velocity });
    }
  }, [count, swing, velocity]);

  useEffect(() => {
    lift.set(isLifted && !isStill ? 1.05 : 1);
  }, [isLifted, isStill, lift]);

  return (
    <g transform={`translate(${String(letter.cx)} ${String(letter.top)})`}>
      <motion.g data-slot="cat-lettering-letter" style={{ ...PIVOT, transform }}>
        <g
          transform={`rotate(${letter.tilt.toFixed(2)}) translate(${String(-letter.width / 2)} 0)`}
        >
          <clipPath id={clipId}>
            <path clipRule="evenodd" d={letter.outline} />
          </clipPath>
          <path
            d={letter.outline}
            fill="#000"
            fillRule="evenodd"
            opacity={0.2}
            transform="translate(4 6)"
          />
          <path
            className="transition-[fill] duration-200"
            d={letter.outline}
            fill={isLifted ? `color-mix(in srgb, ${paper} 78%, white)` : paper}
            fillRule="evenodd"
          />
          <g clipPath={`url(#${clipId})`}>
            {letter.shade === undefined ? null : (
              <path d={letter.shade} fill={stripe} opacity={0.3} />
            )}
            {letter.nicks.map((nick) => (
              <path key={nick} d={nick} fill={stripe} />
            ))}
            {children}
          </g>
          <path
            d={letter.outline}
            fill="none"
            stroke={stripe}
            strokeLinejoin="miter"
            strokeWidth={3}
          />
        </g>
      </motion.g>
    </g>
  );
};
