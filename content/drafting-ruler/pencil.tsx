import { motion, useSpring, useTransform, useVelocity } from "motion/react";

import type { Ruler } from "./use-ruler";

const LEAN = 38;

/** The pencil, resting on its tip at the origin and leaning away to the right. */
export const Pencil = ({
  flip,
  lead,
  ruler,
  top,
  unit,
}: {
  flip: boolean;
  lead: string;
  ruler: Ruler;
  top: number;
  unit: number;
}) => {
  const { drawn, press, still } = ruler;
  const velocity = useSpring(useVelocity(drawn), { damping: 24, stiffness: 160 });
  const side = flip ? -1 : 1;

  const hold = useTransform(() => {
    const up = 1 - press.get();
    const drag = still ? 0 : Math.max(-7, Math.min(7, velocity.get() * 0.35));

    return `translate(${String(up * 5)}px, ${String(up * -9 * side)}px) scaleY(${String(side)}) rotate(${String(LEAN - drag)}deg)`;
  });

  const shadow = useTransform(() => {
    const up = 1 - press.get();

    return `translate(${String(up * 9)}px, ${String(up * 7)}px) scaleY(${String(side)}) rotate(${String(LEAN + (flip ? -14 : 14))}deg)`;
  });

  const height = unit * 5.4;
  const box = { height, left: -height / 20, top: -height, width: height / 10 };

  return (
    <motion.div
      aria-hidden="true"
      data-slot="drafting-ruler-pencil"
      className="pointer-events-none absolute left-0"
      style={{ top }}
      initial={{ opacity: 0, x: 26, y: -26 * side }}
      animate={{ opacity: 1, x: 0, y: 0 }}
      exit={{ opacity: 0, x: 26, y: -26 * side }}
      transition={{ duration: 0.18, ease: "easeOut" }}
    >
      <motion.div className="absolute top-0 left-0 size-0" style={{ transform: shadow }}>
        <div
          className="absolute origin-bottom rounded-t-[3px] bg-linear-to-t from-slate-900/45 to-slate-900/0 blur-[4px] [clip-path:polygon(50%_100%,100%_86%,100%_0,0_0,0_86%)]"
          style={{ ...box, height: height * 0.8, top: -height * 0.8 }}
        />
      </motion.div>
      <motion.div className="absolute top-0 left-0 size-0" style={{ transform: hold }}>
        <svg viewBox="0 0 24 240" className="absolute overflow-visible" style={box}>
          <path d="M12 240L6 218H18Z" fill={lead} />
          <path d="M9.6 231.5L2 204H22L14.4 231.5Q12 229 9.6 231.5Z" fill="#e8cfa6" />
          <path d="M14.4 231.5L22 204H16L12.6 230.3Z" fill="#c9a878" />
          <path d="M2 24V206Q5 199 8 206V24Z" fill="#475569" />
          <path d="M8 24V206Q12 198 16 206V24Z" fill="#334155" />
          <path d="M16 24V206Q19 199 22 206V24Z" fill="#1e293b" />
          <path d="M8.6 24V203" stroke="#94a3b8" strokeOpacity="0.55" strokeWidth="1" />
          <path d="M2 40H22V30H2Z" fill="#cbd5e1" />
          <path d="M2 30H22V5Q22 0 17 0H7Q2 0 2 5Z" fill="#dc4b4b" />
          <path d="M5.4 28V4" stroke="#fff" strokeOpacity="0.45" strokeWidth="1.6" />
          <text
            transform="translate(12 60) rotate(90)"
            dominantBaseline="central"
            fontSize="8.5"
            letterSpacing="1.5"
            className="fill-slate-300 font-semibold"
          >
            2H
          </text>
        </svg>
      </motion.div>
    </motion.div>
  );
};
