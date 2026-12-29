import {
  AnimatePresence,
  motion,
  useAnimationFrame,
  useMotionValue,
  useTransform,
} from "motion/react";
import { cn } from "cn";

import type { TunerStation } from "./tuner-dial";
import { angleFor, CENTRE, onArch, RADIUS, wavePath } from "./tuner-dial";
import type { Tuner } from "./use-tuner";

const arc = (radius: number) =>
  `M${String(CENTRE.x - radius)} ${String(CENTRE.y)}A${String(radius)} ${String(radius)} 0 0 1 ${String(CENTRE.x + radius)} ${String(CENTRE.y)}`;

const NODES = [50, 90, 310, 350] as const;

const Wave = ({
  height,
  max,
  min,
  tuner,
}: {
  height: number;
  max: number;
  min: number;
  tuner: Tuner;
}) => {
  const { frequency, still, strength } = tuner;
  const path = useMotionValue(wavePath(0, 0, -90, height));

  useAnimationFrame((time) => {
    path.set(
      wavePath(
        still ? 0 : time / 1000,
        strength.get(),
        angleFor(frequency.get(), min, max),
        height,
      ),
    );
  });

  return <motion.path d={path} strokeWidth="0.9" className="opacity-60" />;
};

/** The arch, the sound inside it, the stations marked along it and the ring that rides it. */
export const TunerArch = ({
  max,
  min,
  stations,
  tuner,
  wave = 9,
}: {
  max: number;
  min: number;
  stations: readonly TunerStation[];
  tuner: Tuner;
  wave?: number;
}) => {
  const { dragging, frequency, still, tuned } = tuner;

  const carriage = useTransform(() => {
    const degrees = angleFor(frequency.get(), min, max);
    const { x, y } = onArch(degrees, RADIUS.middle);

    return `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) rotate(${(degrees + 90).toFixed(2)}deg)`;
  });

  return (
    <g data-slot="eye-tuner-arch">
      <path d={arc(RADIUS.outer)} />
      <path d={arc(RADIUS.inner)} />
      {wave > 0 && <Wave height={wave} max={max} min={min} tuner={tuner} />}
      <ellipse
        cx="70"
        cy="250"
        rx="20"
        ry="8"
        transform="rotate(-15 70 250)"
        className="fill-(--tuner-paper)"
      />
      <ellipse
        cx="330"
        cy="250"
        rx="20"
        ry="8"
        transform="rotate(15 330 250)"
        className="fill-(--tuner-paper)"
      />
      {NODES.map((x) => (
        <circle key={x} cx={x} cy="250" r="3" className="fill-(--tuner-blue) stroke-none" />
      ))}

      {stations.map((station) => {
        const { x, y } = onArch(angleFor(station.frequency, min, max), RADIUS.outer);

        return (
          <circle
            key={station.frequency}
            cx={x}
            cy={y}
            r="3"
            className={cn(
              "stroke-[1.2] transition-[fill,stroke] duration-200",
              station === tuned
                ? "fill-(--tuner-red) stroke-(--tuner-red)"
                : "fill-(--tuner-paper)",
            )}
          />
        );
      })}

      <motion.g
        data-slot="eye-tuner-needle"
        style={{ originX: "0px", originY: "0px", transform: carriage, transformBox: "view-box" }}
      >
        <path d="M0 -27V-128" strokeDasharray="4 4" />
        <AnimatePresence>
          {tuned && !still && (
            <motion.ellipse
              key={tuned.frequency}
              rx="30"
              ry="12"
              className="stroke-(--tuner-red)"
              initial={{ opacity: 0.9, scale: 1 }}
              animate={{ opacity: 0, scale: 1.9 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.7, ease: "easeOut" }}
            />
          )}
        </AnimatePresence>
        <ellipse rx="34" ry="16" className="fill-(--tuner-paper) stroke-none" />
        <motion.ellipse
          rx="30"
          ry="12"
          animate={{ scale: dragging ? 1.1 : 1 }}
          transition={{ bounce: 0.4, type: "spring", visualDuration: 0.2 }}
          className="fill-(--tuner-paper)"
        />
        <ellipse
          rx="38"
          ry="19"
          className="stroke-2 opacity-0 group-has-focus-visible/tuner:opacity-100"
        />
      </motion.g>
    </g>
  );
};
