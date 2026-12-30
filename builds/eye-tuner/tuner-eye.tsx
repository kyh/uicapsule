import { useEffect, useId } from "react";
import { animate, motion, useMotionValue, useSpring, useTransform } from "motion/react";

import { angleFor, mix, onArch } from "./tuner-dial";
import type { Tuner } from "./use-tuner";

const noop = () => null;

const EYE = { x: 200, y: 262 } as const;

const LASHES = [
  [-40, -15, -45, -25],
  [-25, -25, -28, -38],
  [0, -30, 0, -45],
  [25, -25, 28, -38],
  [40, -15, 45, -25],
] as const;

const SPOKES = Array.from({ length: 8 }, (_, index) => (index * Math.PI) / 4);

const BLINKS = [2.6, 4.1, 3.3, 5.2] as const;

export const TunerEye = ({
  blink = true,
  dilation = 1,
  max,
  min,
  tuner,
}: {
  blink?: boolean;
  dilation?: number;
  max: number;
  min: number;
  tuner: Tuner;
}) => {
  const clip = useId();
  const { dragging, frequency, still, strength } = tuner;
  const wide = useSpring(strength, { damping: 15, stiffness: 210 });
  const open = still ? strength : wide;
  const lid = useMotionValue(1);

  const looking = useTransform(() => {
    const to = onArch(angleFor(frequency.get(), min, max), 1, { x: 0, y: 0 });

    return to.x;
  });

  const lookingUp = useTransform(
    () => onArch(angleFor(frequency.get(), min, max), 1, { x: 0, y: 0 }).y,
  );

  const quick = { damping: 26, stiffness: 420 };
  const gazeX = useSpring(looking, quick);
  const gazeY = useSpring(lookingUp, quick);
  const x = useTransform(() => gazeX.get() * mix(21, 24, open.get()));
  const y = useTransform(() => gazeY.get() * mix(12, 9, open.get()));

  const outline = useTransform(() => {
    const height = mix(35, 35 + 19 * dilation, open.get()) * lid.get();
    const lower = mix(35, 35 + 7 * dilation, open.get()) * mix(0.55, 1, lid.get());

    return `M-50 0Q0 ${(-height).toFixed(2)} 50 0Q0 ${lower.toFixed(2)} -50 0Z`;
  });

  const iris = useTransform(() => mix(16, 16 + 5 * dilation, open.get()));
  const pupil = useTransform(() => Math.max(1, mix(3, 3 + 6 * dilation, open.get())));

  const lashes = useTransform(
    () =>
      `translate(0px, ${((1 - lid.get()) * 17 - open.get() * 7 * dilation).toFixed(2)}px) scale(${mix(1, 1 + 0.09 * dilation, open.get()).toFixed(3)}, ${(mix(1, 1 + 0.16 * dilation, open.get()) * mix(0.55, 1, lid.get())).toFixed(3)})`,
  );

  const spokes = useTransform(() =>
    SPOKES.map((angle) => {
      const from = pupil.get() + 1.5;
      const to = iris.get();

      return `M${(Math.cos(angle) * from).toFixed(2)} ${(Math.sin(angle) * from).toFixed(2)}L${(Math.cos(angle) * to).toFixed(2)} ${(Math.sin(angle) * to).toFixed(2)}`;
    }).join(""),
  );

  const blinking = blink && !still && !dragging;

  useEffect(() => {
    if (!blinking) {
      lid.set(1);

      return noop;
    }

    let turn = 0;
    let timer = 0;

    const next = () => {
      timer = window.setTimeout(
        () => {
          animate(lid, [1, 0.03, 1], { duration: 0.26, ease: "easeInOut", times: [0, 0.4, 1] });
          turn += 1;
          next();
        },
        (BLINKS[turn % BLINKS.length] ?? 4) * 1000,
      );
    };

    next();

    return () => {
      window.clearTimeout(timer);
    };
  }, [blinking, lid]);

  return (
    <g data-slot="eye-tuner-eye" transform={`translate(${String(EYE.x)} ${String(EYE.y)})`}>
      <clipPath id={clip}>
        <motion.path d={outline} />
      </clipPath>
      <motion.path d={outline} className="fill-(--tuner-paper) stroke-none" />
      <g clipPath={`url(#${clip})`}>
        <motion.g style={{ x, y }}>
          <motion.circle r={iris} />
          <motion.path d={spokes} />
          <motion.circle r={pupil} className="fill-(--tuner-blue) stroke-none" />
        </motion.g>
      </g>
      <motion.path d={outline} />
      <motion.g
        style={{ originX: "0px", originY: "0px", transform: lashes, transformBox: "view-box" }}
      >
        {LASHES.map(([x1, y1, x2, y2]) => (
          <line key={x1} x1={x1} y1={y1} x2={x2} y2={y2} />
        ))}
      </motion.g>
    </g>
  );
};
