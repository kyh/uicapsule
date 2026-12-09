"use client";

import { cn } from "cn";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import type { ComponentProps } from "react";
import { useRef, useState } from "react";

import { Grain, OBJECT, Shadow, useControllable, usePress, useSvgIds } from "./literal-core";

type ToastVariant = "default" | "success" | "error";

const NEXT = { default: "success", error: "default", success: "error" } as const;

const TOAST = {
  default: {
    crumb: ["#FAF0DA", "#EEDAB2"],
    crust: ["#EDC88C", "#DCAB68"],
    edge: "#C99858",
    grain: "#C29A62",
    pore: "#E2C38E",
  },
  error: {
    crumb: ["#463A39", "#2B2221"],
    crust: ["#4B3E3B", "#2F2624"],
    edge: "#1E1817",
    grain: "#0F0B0B",
    pore: "#1A1413",
  },
  success: {
    crumb: ["#EFBC6C", "#DC9D47"],
    crust: ["#D59248", "#BB7631"],
    edge: "#9C5E24",
    grain: "#A0642A",
    pore: "#C4873C",
  },
} as const;

const CRUST =
  "M32 106Q24 106 24 98V60Q11 56 11 40Q11 18 38 15Q60 12 82 15Q109 18 109 40Q109 56 96 60V98Q96 106 88 106Z";

const CRUMB =
  "M38 99Q31 99 31 92V55Q19 52 19 40Q19 24 41 22Q60 20 79 22Q101 24 101 40Q101 52 89 55V92Q89 99 82 99Z";

const PORES = [
  [42, 36, 2.6],
  [63, 31, 1.8],
  [80, 38, 2.2],
  [52, 47, 1.5],
  [88, 52, 1.7],
  [40, 62, 2],
  [72, 60, 2.8],
  [56, 71, 1.6],
  [83, 77, 2.1],
  [44, 82, 2.4],
  [66, 88, 1.9],
  [79, 92, 1.4],
  [50, 93, 1.7],
] as const;

const STEAM = ["M46 9q-3.5-4 0-8t0-8", "M60 6q-3.5-4.5 0-9t0-9", "M74 9q-3.5-4 0-8t0-8"];

const VARIANTS = ["default", "success", "error"] as const;

const ToastLayer = ({ id, name }: { id: (key: string) => string; name: ToastVariant }) => {
  const tone = TOAST[name];

  return (
    <g>
      <path d={CRUST} transform="translate(0 4)" fill={tone.edge} />
      <path d={CRUST} fill={`url(#${id(`crust-${name}`)})`} />
      <Grain
        id={id(`crust-grain-${name}`)}
        clipPath={`url(#${id("crust-clip")})`}
        color={tone.grain}
        opacity={0.35}
        seed={7}
      />
      <path d={CRUMB} fill={`url(#${id(`crumb-${name}`)})`} />
      <Grain id={id(`grain-${name}`)} clipPath={`url(#${id("clip")})`} color={tone.grain} />
      {PORES.map(([cx, cy, r]) => (
        <ellipse
          key={`${cx}-${cy}`}
          cx={cx}
          cy={cy}
          rx={r}
          ry={r * 0.6}
          fill={tone.pore}
          opacity={0.9}
        />
      ))}
    </g>
  );
};

interface ToastOwnProps {
  variant?: ToastVariant;
  defaultVariant?: ToastVariant;
  onVariantChange?: (variant: ToastVariant) => void;
}

type LiteralToastProps = Omit<ComponentProps<"button">, keyof ToastOwnProps | "children"> &
  ToastOwnProps;

const LiteralToast = ({
  className,
  variant,
  defaultVariant = "default",
  onVariantChange,
  onClick,
  ...props
}: LiteralToastProps) => {
  const [current, setCurrent] = useControllable(variant, defaultVariant, onVariantChange);
  const [scope, press, animate] = usePress();
  const reduce = useReducedMotion() === true;
  const id = useSvgIds();
  const [under, setUnder] = useState<ToastVariant>(current);
  const airborne = useRef(false);

  const pop = () => {
    setUnder(current);
    setCurrent(NEXT[current]);

    if (reduce) {
      press();

      return;
    }

    if (!airborne.current) {
      void hop();
    }
  };

  const hop = async () => {
    airborne.current = true;
    await animate(
      scope.current,
      { rotate: [null, -6, 0], scale: [null, 1.02, 1], y: [null, -26, 0] },
      {
        duration: 0.55,
        ease: [
          [0.2, 0.8, 0.3, 1],
          [0.5, 0, 0.75, 0],
        ],
        times: [0, 0.4, 1],
      },
    );
    await animate(scope.current, { scaleY: [null, 0.93, 1.02, 1] }, { duration: 0.26 });
    airborne.current = false;
  };

  return (
    <button
      type="button"
      data-slot="literal-toast"
      data-variant={current}
      aria-label={`Toast, ${current}`}
      className={cn(OBJECT, className)}
      {...props}
      onClick={(event) => {
        onClick?.(event);

        if (!event.defaultPrevented) {
          pop();
        }
      }}
    >
      <svg
        viewBox="0 0 120 120"
        aria-hidden
        className="absolute inset-0 size-full overflow-visible"
      >
        <Shadow id={id("shadow")} cy={107} rx={42} ry={6} />
      </svg>
      <span ref={scope} className="block size-full origin-bottom">
        <svg viewBox="0 0 120 120" aria-hidden className="size-full overflow-visible">
          <defs>
            {VARIANTS.map((name) => {
              const tone = TOAST[name];
              const inner = name === "error" ? tone.crumb[1] : tone.crumb[0];
              const outer = name === "error" ? tone.crumb[0] : tone.crumb[1];

              return (
                <g key={name}>
                  <linearGradient id={id(`crust-${name}`)} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor={tone.crust[0]} />
                    <stop offset="1" stopColor={tone.crust[1]} />
                  </linearGradient>
                  <radialGradient id={id(`crumb-${name}`)} cx="0.5" cy="0.55" r="0.7">
                    <stop offset="0" stopColor={inner} />
                    <stop offset="1" stopColor={outer} />
                  </radialGradient>
                </g>
              );
            })}
            <linearGradient id={id("butter")} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#FFF8CF" />
              <stop offset="1" stopColor="#F5D85E" />
            </linearGradient>
            <clipPath id={id("clip")}>
              <path d={CRUMB} />
            </clipPath>
            <clipPath id={id("crust-clip")}>
              <path d={CRUST} />
            </clipPath>
          </defs>
          <AnimatePresence>
            {current === "error" && (
              <motion.g
                key="steam"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0, transition: { duration: 0.3 } }}
              >
                {STEAM.map((d, i) => (
                  <motion.path
                    key={d}
                    d={d}
                    fill="none"
                    stroke="#A1A1AA"
                    strokeWidth={2.4}
                    strokeLinecap="round"
                    initial={{ opacity: 0, y: 4 }}
                    animate={
                      reduce ? { opacity: 0.8, y: 0 } : { opacity: [0.25, 0.9, 0.25], y: [4, -4] }
                    }
                    transition={
                      reduce
                        ? { duration: 0.2 }
                        : { delay: i * 0.35, duration: 2.2, ease: "easeInOut", repeat: Infinity }
                    }
                  />
                ))}
              </motion.g>
            )}
          </AnimatePresence>
          {under !== current && <ToastLayer id={id} name={under} />}
          <motion.g
            key={current}
            initial={under === current ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={
              under === "error"
                ? { delay: 0.12, duration: 0.14, ease: "easeOut" }
                : { duration: 0.45, ease: "easeOut" }
            }
            onAnimationComplete={() => {
              setUnder(current);
            }}
          >
            <ToastLayer id={id} name={current} />
          </motion.g>
          <path
            d="M27 30Q34 21 50 19"
            fill="none"
            stroke="#fff"
            strokeWidth={2.2}
            strokeLinecap="round"
            opacity={current === "error" ? 0 : 0.5}
            className="transition-opacity duration-500"
          />
          <AnimatePresence>
            {current === "success" && (
              <motion.g
                key="butter"
                initial={reduce ? false : { opacity: 0, scale: 0.6 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scaleY: 0.4, transition: { duration: 0.1, ease: "easeIn" } }}
                transition={{ damping: 16, stiffness: 420, type: "spring" }}
                style={{ transformOrigin: "60px 66px" }}
              >
                <path
                  d="M47 57Q60 50 73 56Q82 62 77 75Q71 83 60 81Q46 81 45 71Q42 61 47 57Z"
                  fill="#F6DA70"
                  opacity={0.85}
                />
                <rect
                  x={50}
                  y={58}
                  width={20}
                  height={15}
                  rx={4.5}
                  fill={`url(#${id("butter")})`}
                  stroke="#E8C84E"
                  strokeWidth={0.8}
                />
                <rect x={53} y={60.5} width={12} height={3} rx={1.5} fill="#fff" opacity={0.7} />
              </motion.g>
            )}
          </AnimatePresence>
        </svg>
      </span>
    </button>
  );
};

export { LiteralToast };

export type { LiteralToastProps, ToastVariant };
