import { AnimatePresence, motion } from "motion/react";

import { shade } from "./palette";
import type { ReadWord } from "./reading";
import { linesOf } from "./use-boxes";
import type { CardLayout } from "./use-boxes";

const WIPE = { bounce: 0, type: "spring", visualDuration: 0.38 } as const;

export const passagesOf = (claim: number, words: readonly ReadWord[], layout: CardLayout) => {
  const runs: ReadWord[][] = [];

  for (const word of words) {
    if (word.claims.includes(claim)) {
      const run = runs.at(-1);

      if (run && run.at(-1)?.id === word.id - 1) {
        run.push(word);
      } else {
        runs.push([word]);
      }
    }
  }

  return runs.flatMap((run) => linesOf(run.flatMap(({ id }) => layout.words[id] ?? [])));
};

interface EvidenceProps {
  claim: number | null;
  hue: number;
  layout: CardLayout;
  reduced: boolean;
  words: readonly ReadWord[];
}

const threadOf = (claim: number, words: readonly ReadWord[], layout: CardLayout) => {
  const dot = layout.dots[claim];
  const lines = passagesOf(claim, words, layout);
  const [first] = lines;

  if (!dot || !first) {
    return null;
  }

  const { em } = layout;
  const gutter = em * 0.62;
  const edge = em * 1.02;
  const bend = em * 0.3;
  const start = { x: dot.left - em * 0.12, y: dot.top + dot.height / 2 };
  const middles = [...new Set(lines.map((line) => Math.round(line.top + line.height / 2)))];
  const [top = start.y, ...others] = middles;

  const trunk = [
    `M${start.x} ${start.y}`,
    `H${gutter + bend}`,
    `Q${gutter} ${start.y} ${gutter} ${start.y - bend}`,
    `V${top + bend}`,
    `Q${gutter} ${top} ${gutter + bend} ${top}`,
    `H${edge}`,
  ].join("");

  const branches = others.map(
    (y) => `M${gutter} ${y + bend}Q${gutter} ${y} ${gutter + bend} ${y}H${edge}`,
  );

  return { branches, lines, trunk };
};

export const Evidence = ({ claim, hue, layout, reduced, words }: EvidenceProps) => {
  const thread = claim === null ? null : threadOf(claim, words, layout);
  const instant = { duration: reduced ? 0 : 0.18 };

  return (
    <div aria-hidden className="pointer-events-none absolute inset-0">
      <AnimatePresence>
        {thread && (
          <motion.div
            key={claim}
            className="absolute inset-0"
            exit={{ opacity: 0 }}
            transition={instant}
          >
            {thread.lines.map((line, index) => (
              <motion.span
                key={`${line.top}-${line.left}`}
                className="absolute origin-left rounded-[0.3em]"
                initial={{ opacity: reduced ? 1 : 0, scaleX: reduced ? 1 : 0 }}
                animate={{ opacity: 1, scaleX: 1 }}
                transition={{
                  ...(reduced ? instant : WIPE),
                  delay: reduced ? 0 : 0.12 + index * 0.1,
                }}
                style={{
                  background: shade(hue, "accent", 0.34),
                  height: line.height + layout.em * 0.1,
                  left: line.left - layout.em * 0.14,
                  top: line.top - layout.em * 0.05,
                  width: line.width + layout.em * 0.26,
                }}
              />
            ))}
            <svg className="absolute inset-0 size-full overflow-visible" fill="none">
              <motion.path
                d={thread.trunk}
                initial={{ pathLength: reduced ? 1 : 0, pathSpacing: 1.1 }}
                animate={{ pathLength: 1, pathSpacing: 1.1 }}
                transition={reduced ? instant : WIPE}
                stroke={shade(hue, "accent")}
                strokeWidth={layout.em * 0.07}
              />
              {thread.branches.map((branch, index) => (
                <motion.path
                  key={branch}
                  d={branch}
                  initial={{ opacity: 0, pathLength: reduced ? 1 : 0, pathSpacing: 1.1 }}
                  animate={{ opacity: 1, pathLength: 1, pathSpacing: 1.1 }}
                  transition={{
                    ...(reduced ? instant : WIPE),
                    delay: reduced ? 0 : 0.15 + index * 0.06,
                  }}
                  stroke={shade(hue, "accent")}
                  strokeWidth={layout.em * 0.07}
                />
              ))}
            </svg>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
