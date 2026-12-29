import { motion, useTransform } from "motion/react";
import type { MotionValue } from "motion/react";

import { shade } from "./palette";
import type { CardLayout } from "./use-boxes";
import { centerOf } from "./use-gaze";

interface ReadingLightProps {
  headX: MotionValue<number>;
  headY: MotionValue<number>;
  hue: number;
  isOn: boolean;
  layout: CardLayout;
  strength: number;
}

export const ReadingLight = ({ headX, headY, hue, isOn, layout, strength }: ReadingLightProps) => {
  const { em, eye } = layout;
  const from = eye ? centerOf(eye) : { x: 0, y: 0 };

  const beam = useTransform(() => {
    const x = headX.get();
    const y = headY.get();

    return `M${from.x} ${from.y}L${x - em * 2.6} ${y}L${x + em * 2.6} ${y}Z`;
  });

  const mask = useTransform(
    () =>
      `radial-gradient(circle ${Math.max(1, Math.hypot(headX.get() - from.x, headY.get() - from.y))}px at ${from.x}px ${from.y}px, rgba(0,0,0,0.9), rgba(0,0,0,0.35) 65%, transparent)`,
  );

  return (
    <motion.div
      aria-hidden
      data-slot="insight-card-light"
      className="pointer-events-none absolute inset-0"
      initial={false}
      animate={{ opacity: isOn ? strength : 0 }}
      transition={{ duration: isOn ? 0.35 : 0.5, ease: "easeOut" }}
    >
      <motion.svg className="absolute inset-0 size-full blur-[0.35em]" style={{ maskImage: mask }}>
        <motion.path d={beam} fill={shade(hue, "accent", 0.44)} />
      </motion.svg>
      <motion.div className="absolute top-0 left-0 size-0" style={{ x: headX, y: headY }}>
        <div
          className="absolute h-[4.2em] w-[9em] -translate-1/2 rounded-full"
          style={{
            background: `radial-gradient(closest-side, ${shade(hue, "title", 0.3)}, ${shade(hue, "accent", 0.22)} 45%, transparent)`,
          }}
        />
      </motion.div>
    </motion.div>
  );
};
