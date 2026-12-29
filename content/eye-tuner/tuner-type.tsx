import { AnimatePresence, motion, useTransform } from "motion/react";
import { cn } from "cn";

import type { Tuner } from "./use-tuner";

/** Dashed construction lines; the middle one runs from the eye to the number while a station is in. */
export const TunerGuides = ({ tuner }: { tuner: Tuner }) => {
  const { still, strength, tuned } = tuner;
  const flow = useTransform(strength, [0, 1], [0.45, 0.85]);
  const running = tuned !== null && !still;

  return (
    <g strokeDasharray="4 4">
      <path d="M50 256V450M350 256V450" className="opacity-30" />
      <motion.path
        d="M200 288V392"
        style={{ opacity: flow }}
        animate={{ strokeDashoffset: running ? [0, -16] : 0 }}
        transition={
          running
            ? { duration: 0.9, ease: "linear", repeat: Number.POSITIVE_INFINITY }
            : { duration: 0 }
        }
      />
    </g>
  );
};

/** Everything set in type: the headings, the caption and the number, printed out of register in static. */
export const TunerType = ({
  idleLabel,
  tuner,
  unitLabel,
}: {
  idleLabel: string;
  tuner: Tuner;
  unitLabel: string;
}) => {
  const { frequency, still, strength, tuned } = tuner;
  const readout = useTransform(() => frequency.get().toFixed(1));
  const x = useTransform(() => (1 - strength.get()) * 3.2);
  const y = useTransform(() => (1 - strength.get()) * -1.8);

  return (
    <>
      <g className="fill-(--tuner-red) stroke-(--tuner-paper) stroke-6 font-[Zen_Maru_Gothic] text-[24px] [paint-order:stroke] font-medium tracking-[2px]">
        <text x="20" y="134" transform="rotate(-10 20 134)">
          周波数
        </text>
        <text x="342" y="148">
          同調
        </text>
      </g>

      <g className="stroke-none font-[Cutive_Mono] text-[14px] tracking-[1px]">
        <rect x="116" y="332" width="168" height="20" className="fill-(--tuner-paper)" />
        <AnimatePresence initial={false}>
          <motion.text
            key={tuned?.frequency ?? "static"}
            data-slot="eye-tuner-caption"
            x="200"
            y="347"
            textAnchor="middle"
            className={cn("uppercase", tuned ? "fill-(--tuner-red)" : "fill-(--tuner-blue)")}
            initial={{ opacity: 0, translateY: still ? 0 : 5 }}
            animate={{ opacity: 1, translateY: 0 }}
            exit={{ opacity: 0, transition: { duration: 0.08 }, translateY: still ? 0 : -5 }}
            transition={{ delay: still ? 0 : 0.08, duration: 0.16 }}
          >
            {tuned ? `${tuned.reading} // ${tuned.gloss}` : idleLabel}
          </motion.text>
        </AnimatePresence>
        <text x="200" y="467" textAnchor="middle" className="fill-(--tuner-blue)">
          {unitLabel}
        </text>
      </g>

      <g
        data-slot="eye-tuner-readout"
        className="stroke-none font-[Zen_Maru_Gothic] text-[64px] font-bold tabular-nums"
      >
        <motion.g style={{ x, y }}>
          <motion.text
            x="200"
            y="443"
            textAnchor="middle"
            className="fill-(--tuner-blue) opacity-35 mix-blend-multiply"
          >
            {readout}
          </motion.text>
        </motion.g>
        <motion.text x="200" y="443" textAnchor="middle" className="fill-(--tuner-red)">
          {readout}
        </motion.text>
      </g>
    </>
  );
};
