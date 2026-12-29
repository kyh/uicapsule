import { useEffect } from "react";
import { animate, motion, useMotionValue, useReducedMotion, useTransform } from "motion/react";
import type { MotionValue } from "motion/react";
import { cn } from "cn";

import { DAY_HOURS, DEGREES_PER_HOUR } from "./sky";
import type { inkFor } from "./sky";

const HOURS = Array.from({ length: DAY_HOURS }, (_, hour) => hour);
const EMBLEM_RADIUS = 1.62;
const RING_RADIUS = 37;
const STAGGER = 0.45;
const REACH_HOURS = 0.85;

const mix = (from: number, to: number, amount: number) => from + (to - from) * amount;

const hoursApart = (first: number, second: number) => {
  const gap = (((first - second) % DAY_HOURS) + DAY_HOURS) % DAY_HOURS;

  return Math.min(gap, DAY_HOURS - gap);
};

interface DialDotProps {
  hour: number;
  isEvent: boolean;
  bloom: MotionValue<number>;
  turn: MotionValue<number>;
}

const DialDot = ({ hour, isEvent, bloom, turn }: DialDotProps) => {
  const angle = ((90 + hour * DEGREES_PER_HOUR) * Math.PI) / 180;
  const x = Math.sin(angle);
  const y = -Math.cos(angle);

  const spread = useTransform(bloom, (value) => {
    const turnToLeave = (hour / DAY_HOURS) * STAGGER;

    return Math.min(1, Math.max(0, value * (1 + STAGGER) - turnToLeave)) + Math.max(0, value - 1);
  });

  const lit = useTransform(turn, (value) =>
    Math.exp(-((hoursApart(value, hour) / REACH_HOURS) ** 2)),
  );

  const transform = useTransform([spread, lit], ([open = 0, glow = 0]: number[]) => {
    const near = 1 - open;
    const left = `${mix(8, 50, open) + EMBLEM_RADIUS * x * near}cqw + ${RING_RADIUS * x * open}cqh`;
    const top = `${(8 + EMBLEM_RADIUS * y) * near}cqw + ${(50 + RING_RADIUS * y) * open}cqh`;
    const scale = mix(1 + glow * 0.5, (isEvent ? 2 : 1.1) + glow * 2.6, open);

    return `translate(calc(${left}), calc(${top})) translate(-50%, -50%) scale(${scale})`;
  });

  const opacity = useTransform([spread, lit], ([open = 0, glow = 0]: number[]) =>
    mix(hour % 2 === 0 ? 0.6 + glow * 0.4 : 0, (isEvent ? 0.75 : 0.45) + glow * 0.5, open),
  );

  return (
    <motion.span
      style={{ opacity, transform }}
      className="absolute top-0 left-0 size-[0.5cqw] rounded-full bg-current will-change-transform"
    />
  );
};

interface DialRingProps {
  open: boolean;
  eventHours: number[];
  turn: MotionValue<number>;
  emblemInk: ReturnType<typeof inkFor>;
  ringInk: ReturnType<typeof inkFor>;
}

/** The corner emblem, whose dots fly out into a full 24-hour dial while the light is turning. */
export const DialRing = ({ open, eventHours, turn, emblemInk, ringInk }: DialRingProps) => {
  const bloom = useMotionValue(open ? 1 : 0);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    const controls = animate(
      bloom,
      open ? 1 : 0,
      reducedMotion === true
        ? { duration: 0 }
        : { bounce: open ? 0.22 : 0.08, type: "spring", visualDuration: open ? 0.5 : 0.6 },
    );

    return () => {
      controls.stop();
    };
  }, [bloom, open, reducedMotion]);

  return (
    <div
      aria-hidden
      data-slot="spectrum-dial-ring"
      className="pointer-events-none absolute inset-0"
    >
      <span
        className={cn(
          "absolute top-[4.5cqw] left-[4.5cqw] size-[7cqw] rounded-full border transition-colors duration-300",
          emblemInk === "dark" ? "border-black/15" : "border-white/25",
        )}
      />
      <div
        className={cn(
          "absolute inset-0 transition-colors duration-300",
          (open ? ringInk : emblemInk) === "dark" ? "text-[#121014]" : "text-white",
        )}
      >
        {HOURS.map((hour) => (
          <DialDot
            key={hour}
            hour={hour}
            isEvent={eventHours.includes(hour)}
            bloom={bloom}
            turn={turn}
          />
        ))}
      </div>
    </div>
  );
};
