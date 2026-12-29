"use client";

import { useId } from "react";
import type { CSSProperties } from "react";
import { Tabs } from "@base-ui/react/tabs";
import { motion } from "motion/react";
import type { MotionValue } from "motion/react";
import { cn } from "cn";

import type { DialSlot } from "./dial-geometry";
import type { DialSection } from "./dial-sections";

import { polar } from "./dial-geometry";
import { DISH_EM } from "./dial-layout";

const ORBIT = 16;
const ITEM = 5.6;
const PIP_ORBIT = 9.6;
const BEAM_SPREAD = 15;

const edge = (radius: number, angle: number) => {
  const { x, y } = polar(angle, radius);

  return `${x.toFixed(3)} ${y.toFixed(3)}`;
};

const BEAM = `M ${edge(7, -BEAM_SPREAD * 1.5)} L ${edge(20.9, -BEAM_SPREAD)} A 20.9 20.9 0 0 1 ${edge(20.9, BEAM_SPREAD)} L ${edge(7, BEAM_SPREAD * 1.5)} Z`;
const LIP = `M ${edge(20.9, -BEAM_SPREAD)} A 20.9 20.9 0 0 1 ${edge(20.9, BEAM_SPREAD)}`;

interface DialBeamProps {
  color: string;
  heading: MotionValue<number>;
  lit: number;
  slots: readonly DialSlot[];
  strength: number;
}

export const DialBeam = ({ color, heading, lit, slots, strength }: DialBeamProps) => {
  const gradientId = useId();

  return (
    <>
      <motion.svg
        aria-hidden
        viewBox="-21 -21 42 42"
        className="pointer-events-none absolute inset-0 size-full"
        initial={false}
        animate={{ opacity: strength }}
        transition={{ duration: 0.22 }}
        style={{ rotate: heading }}
      >
        <defs>
          <radialGradient id={gradientId} cx={0} cy={0} r={21} gradientUnits="userSpaceOnUse">
            <stop offset="0.36" stopColor={color} stopOpacity={0.3} />
            <stop offset="0.7" stopColor={color} stopOpacity={0.1} />
            <stop offset="1" stopColor={color} stopOpacity={0.03} />
          </radialGradient>
        </defs>
        <path d={BEAM} fill={`url(#${gradientId})`} style={{ filter: "blur(0.4px)" }} />
        <path
          d={LIP}
          fill="none"
          stroke={color}
          strokeLinecap="round"
          strokeOpacity={0.45}
          strokeWidth={0.12}
        />
      </motion.svg>
      <svg
        aria-hidden
        viewBox="-21 -21 42 42"
        className="pointer-events-none absolute inset-0 size-full"
      >
        {slots.map(({ angle, index }) => {
          const { x, y } = polar(angle, PIP_ORBIT);

          return (
            <circle
              key={index}
              cx={x}
              cy={y}
              r={0.17}
              fill={color}
              className="transition-[fill-opacity] duration-200"
              fillOpacity={lit === index ? 0.9 : 0.1}
            />
          );
        })}
      </svg>
    </>
  );
};

interface DialRimProps {
  color: string;
  lit: number;
  onHint: (index: number | null) => void;
  onReselect: () => void;
  open: string | null;
  sections: readonly DialSection[];
  slots: readonly DialSlot[];
}

export const DialRim = ({
  color,
  lit,
  onHint,
  onReselect,
  open,
  sections,
  slots,
}: DialRimProps) => (
  <Tabs.List
    loopFocus
    aria-label="Sections"
    data-slot="radial-dial-menu-rim"
    className="absolute inset-0"
  >
    {sections.map(({ icon: Icon, id, label }, index) => {
      const { x, y } = polar(slots[index]?.angle ?? 0, ORBIT);
      const isLit = lit === index;

      const place: CSSProperties & Record<"--light", string> = {
        "--light": color,
        left: `${String((DISH_EM - ITEM) / 2 + x)}em`,
        top: `${String((DISH_EM - ITEM) / 2 + y)}em`,
      };

      return (
        <Tabs.Tab
          key={id}
          value={id}
          aria-label={label}
          data-slot="radial-dial-menu-item"
          data-lit={isLit ? "" : undefined}
          className="absolute flex size-[5.6em] cursor-pointer items-center justify-center rounded-full text-gray-500 outline-0 transition-[color,background-color] duration-200 hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-white/80 data-lit:text-(--light)"
          style={place}
          onBlur={() => {
            onHint(null);
          }}
          onClick={() => {
            if (id === open) {
              onReselect();
            }
          }}
          onFocus={(event) => {
            if (event.currentTarget.matches(":focus-visible")) {
              onHint(index);
            }
          }}
          onPointerMove={(event) => {
            if (event.pointerType === "mouse" && Math.hypot(event.movementX, event.movementY) > 0) {
              onHint(index);
            }
          }}
          onPointerLeave={() => {
            onHint(null);
          }}
        >
          <motion.span
            className="flex"
            initial={false}
            animate={{ scale: isLit ? 1.2 : 1 }}
            transition={{ damping: 14, stiffness: 420, type: "spring" }}
          >
            <Icon
              className={cn(
                "size-[2.4em] transition-[filter] duration-200",
                isLit && "drop-shadow-[0_0_0.6em_var(--light)]",
              )}
              strokeWidth={1.5}
            />
          </motion.span>
        </Tabs.Tab>
      );
    })}
  </Tabs.List>
);
