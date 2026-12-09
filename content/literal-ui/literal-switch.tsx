"use client";

import { Switch as SwitchPrimitive } from "@base-ui/react/switch";
import { cn } from "cn";
import { motion, useAnimate, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";

import { Grain, OBJECT, Shadow, mergeRefs, usePress, useSvgIds } from "./literal-core";

const PLATE = "M42 12H78Q108 12 108 42V78Q108 108 78 108H42Q12 108 12 78V42Q12 12 42 12Z";

const TAPE = "M5 52H115L111 55.5L116 59L111 62.5L115 66H5L9 62.5L4 59L9 55.5Z";

const FADE = "transition-opacity duration-300 ease-out";

const Screw = ({ cy, id }: { cy: number; id: string }) => (
  <g>
    <circle cx={60} cy={cy} r={3.6} fill={`url(#${id})`} stroke="#8E8E93" strokeWidth={0.5} />
    <path d={`M57.8 ${cy + 1.6}L62.2 ${cy - 1.6}`} stroke="#77777C" strokeWidth={1} />
  </g>
);

type LiteralSwitchProps = Omit<SwitchPrimitive.Root.Props, "className" | "children"> & {
  className?: string;
};

const ROCKER = { damping: 18, stiffness: 900, type: "spring" } as const;

const LiteralSwitch = ({
  className,
  disabled,
  checked,
  defaultChecked = false,
  onCheckedChange,
  ...props
}: LiteralSwitchProps) => {
  const [inner, setInner] = useState(defaultChecked);
  const on = checked ?? inner;
  const [tape, animate] = useAnimate<SVGGElement>();
  const [scope, press] = usePress();
  const rootRef = useRef<HTMLElement>(null);
  const reduce = useReducedMotion() === true;
  const id = useSvgIds();

  useEffect(() => {
    const root = rootRef.current;

    const wiggle = () => {
      if (disabled !== true || tape.current === null) {
        return;
      }

      if (reduce) {
        return;
      }

      void animate(tape.current, { rotate: [0, 5, -4, 3, 0] }, { duration: 0.5 });
    };

    root?.addEventListener("click", wiggle);

    return () => {
      root?.removeEventListener("click", wiggle);
    };
  }, [disabled, reduce, animate, tape]);

  return (
    <SwitchPrimitive.Root
      data-slot="literal-switch"
      aria-label="Light switch"
      className={cn(OBJECT, "group", className)}
      disabled={disabled}
      {...props}
      ref={mergeRefs(rootRef, props.ref)}
      checked={on}
      onCheckedChange={(next, details) => {
        setInner(next);
        press();
        onCheckedChange?.(next, details);
      }}
    >
      <span ref={scope} className="block size-full">
        <svg viewBox="0 0 120 120" aria-hidden className="size-full overflow-visible">
          <Shadow id={id("shadow")} cy={109} rx={42} ry={6} />
          <defs>
            <linearGradient id={id("off")} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#E0DFDA" />
              <stop offset="1" stopColor="#CDCCC6" />
            </linearGradient>
            <linearGradient id={id("on")} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#F6EA7C" />
              <stop offset="1" stopColor="#EED73C" />
            </linearGradient>
            <linearGradient id={id("dim")} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#F5F5F3" />
              <stop offset="1" stopColor="#EAEAE7" />
            </linearGradient>
            <linearGradient id={id("press-top")} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#BDBDBA" />
              <stop offset="1" stopColor="#FFFFFF" />
            </linearGradient>
            <linearGradient id={id("press-bottom")} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#FFFFFF" />
              <stop offset="1" stopColor="#BDBDBA" />
            </linearGradient>
            <linearGradient id={id("screw")} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#F4F4F5" />
              <stop offset="1" stopColor="#A1A1AA" />
            </linearGradient>
            <radialGradient id={id("glow")}>
              <stop offset="0" stopColor="#FF6A3D" stopOpacity={1} />
              <stop offset="1" stopColor="#FF6A3D" stopOpacity={0} />
            </radialGradient>
            <clipPath id={id("tape-clip")}>
              <path d={TAPE} />
            </clipPath>
          </defs>
          <path d={PLATE} transform="translate(0 4)" fill="#B6B5AF" />
          <path
            d={PLATE}
            transform="translate(0 4)"
            fill="#D3BD2B"
            className={cn(FADE, "opacity-0 group-data-checked:opacity-100")}
          />
          <path d={PLATE} fill={`url(#${id("off")})`} />
          <path
            d={PLATE}
            fill={`url(#${id("on")})`}
            className={cn(FADE, "opacity-0 group-data-checked:opacity-100")}
          />
          <path
            d={PLATE}
            transform="translate(0 4)"
            style={{ fill: "var(--literal-dim-edge,#DDDCD8)" }}
            className={cn(FADE, "opacity-0 group-data-disabled:opacity-100")}
          />
          <path
            d={PLATE}
            style={{
              fill: "var(--literal-dim,#F3F3F1)",
              stroke: "var(--literal-dim-edge,#E4E4E1)",
            }}
            className={cn(FADE, "opacity-0 group-data-disabled:opacity-100")}
          />
          <path
            d="M24 30Q26 18 40 16"
            fill="none"
            stroke="#fff"
            strokeWidth={2.4}
            strokeLinecap="round"
            opacity={0.55}
          />
          <Screw cy={22} id={id("screw")} />
          <Screw cy={98} id={id("screw")} />
          <motion.g
            className="group-data-disabled:opacity-45"
            initial={false}
            animate={{ y: on ? 1.2 : -1.2 }}
            transition={reduce ? { duration: 0 } : ROCKER}
          >
            <rect x={39} y={29} width={42} height={62} rx={9} fill="#000" opacity={0.16} />
            <rect x={42} y={32} width={36} height={56} rx={7} fill="#FFFFFF" />
            <rect
              x={42}
              y={32}
              width={36}
              height={28}
              rx={7}
              fill={`url(#${id("press-top")})`}
              className={cn(FADE, "opacity-0 group-data-checked:opacity-100")}
            />
            <rect
              x={42}
              y={60}
              width={36}
              height={28}
              rx={7}
              fill={`url(#${id("press-bottom")})`}
              className={cn(FADE, "opacity-100 group-data-checked:opacity-0")}
            />
            <path d="M42 60H78" stroke="#D4D4D1" strokeWidth={0.8} />
            <rect x={55} y={37} width={10} height={3} rx={1.5} fill="#C9C9C6" />
            <rect
              x={55}
              y={37}
              width={10}
              height={3}
              rx={1.5}
              fill="#FF5533"
              className={cn(FADE, "opacity-0 group-data-checked:opacity-100")}
            />
            <circle
              cx={60}
              cy={38.5}
              r={10}
              fill={`url(#${id("glow")})`}
              className={cn(FADE, "opacity-0 group-data-checked:opacity-60")}
            />
            <path d="M60 45V53" stroke="#8E8E93" strokeWidth={1.8} strokeLinecap="round" />
            <circle cx={60} cy={75} r={4.2} fill="none" stroke="#8E8E93" strokeWidth={1.8} />
          </motion.g>
          {disabled === true && (
            <g transform="rotate(-11 60 59)">
              <g ref={tape} style={{ transformBox: "view-box", transformOrigin: "60px 59px" }}>
                <path d={TAPE} fill="#E9D59A" opacity={0.92} />
                <Grain
                  id={id("tape")}
                  clipPath={`url(#${id("tape-clip")})`}
                  color="#B89A4E"
                  opacity={0.5}
                />
                <path d="M42 52V66M80 52V66" stroke="#fff" strokeWidth={1.4} opacity={0.4} />
              </g>
            </g>
          )}
        </svg>
      </span>
    </SwitchPrimitive.Root>
  );
};

export { LiteralSwitch };

export type { LiteralSwitchProps };
