"use client";

import { cn } from "cn";
import { Button } from "@base-ui/react/button";
import { Toggle } from "@base-ui/react/toggle";
import { motion, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";
import { useEffect, useRef, useState } from "react";

import { OBJECT, usePress, useSvgIds } from "./literal-core";

type ButtonVariant = "primary" | "secondary" | "ghost";

const BUTTON = {
  ghost: {
    dish: ["#DCE2EE", "#E8ECF4"],
    edge: "#C7D3EA",
    face: ["#F4F6FB", "#E1E7F2"],
    fill: 0.5,
    glint: 0.95,
    rim: "#A9BDE6",
    stroke: "#AFC2E8",
    thread: "#7D95CC",
  },
  primary: {
    dish: ["#2446E6", "#3159F6"],
    edge: "#1E3FCF",
    face: ["#7090FF", "#2E54F4"],
    fill: 1,
    glint: 0.55,
    rim: "#86A0FF",
    stroke: "none",
    thread: "#F6F0E3",
  },
  secondary: {
    dish: ["#C2C1BB", "#D3D2CC"],
    edge: "#B2B1AB",
    face: ["#E4E3DE", "#CDCCC6"],
    fill: 1,
    glint: 0.45,
    rim: "#E8E7E2",
    stroke: "none",
    thread: "#3D5BDA",
  },
} as const;

const HOLES = [
  [51, 49],
  [69, 49],
  [51, 67],
  [69, 67],
] as const;

const THREAD = ["M51 49V67", "M69 49V67"];

const ButtonFace = ({ variant, stitched }: { variant: ButtonVariant; stitched: boolean }) => {
  const reduce = useReducedMotion() === true;
  const id = useSvgIds();
  const color = BUTTON[variant];

  return (
    <svg viewBox="0 0 120 120" aria-hidden className="size-full overflow-visible">
      <defs>
        <linearGradient id={id("face")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={color.face[0]} />
          <stop offset="1" stopColor={color.face[1]} />
        </linearGradient>
        <linearGradient id={id("dish")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={color.dish[0]} />
          <stop offset="1" stopColor={color.dish[1]} />
        </linearGradient>
        <filter id={id("soft")} x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation={5} />
        </filter>
        <mask id={id("outside")}>
          <rect x="-20" y="-20" width="160" height="160" fill="#fff" />
          <circle cx={60} cy={58} r={45} fill="#000" />
          <circle cx={60} cy={63} r={45} fill="#000" />
        </mask>
        <mask id={id("holes")}>
          <rect width="120" height="120" fill="#fff" />
          {HOLES.map(([cx, cy]) => (
            <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={4.8} fill="#000" />
          ))}
        </mask>
      </defs>
      <ellipse
        cx={60}
        cy={72}
        rx={40}
        ry={30}
        mask={`url(#${id("outside")})`}
        filter={`url(#${id("soft")})`}
        style={{ fill: "var(--literal-shadow,rgb(24 24 27/0.16))" }}
      />
      <g
        mask={`url(#${id("holes")})`}
        style={{ fillOpacity: variant === "ghost" ? "var(--literal-ghost,0.5)" : color.fill }}
      >
        <circle cx={60} cy={63} r={45} fill={color.edge} />
        <circle
          cx={60}
          cy={58}
          r={45}
          fill={`url(#${id("face")})`}
          stroke={color.stroke}
          strokeWidth={1.2}
        />
        <circle
          cx={60}
          cy={58}
          r={31}
          fill={`url(#${id("dish")})`}
          stroke={variant === "ghost" ? color.stroke : "none"}
          strokeWidth={1}
        />
        <circle
          cx={60}
          cy={59}
          r={30}
          fill="none"
          stroke={color.rim}
          strokeWidth={1.6}
          opacity={0.7}
        />
        {HOLES.map(([cx, cy]) => (
          <circle
            key={`${cx}-${cy}`}
            cx={cx}
            cy={cy}
            r={5.6}
            fill="none"
            stroke={color.edge}
            strokeWidth={1.4}
            opacity={0.7}
          />
        ))}
      </g>
      <path
        d="M24 48A37 37 0 0 1 46 22"
        fill="none"
        stroke="#fff"
        strokeWidth={2.6}
        strokeLinecap="round"
        opacity={color.glint}
      />
      <path
        d="M56 17H64"
        stroke="#fff"
        strokeWidth={2.6}
        strokeLinecap="round"
        opacity={color.glint * 0.8}
      />
      {variant === "ghost" && (
        <path
          d="M96 72A38 38 0 0 1 72 96"
          fill="none"
          stroke="#fff"
          strokeWidth={2.4}
          strokeLinecap="round"
          opacity={0.9}
        />
      )}
      {THREAD.map((d, i) => (
        <motion.path
          key={d}
          d={d}
          fill="none"
          stroke={color.thread}
          strokeWidth={3.6}
          strokeLinecap="round"
          initial={false}
          animate={{ opacity: stitched ? 1 : 0, pathLength: stitched ? 1 : 0 }}
          transition={{
            delay: stitched && !reduce ? i * 0.16 : 0,
            duration: reduce ? 0 : 0.26,
            ease: [0.23, 1, 0.32, 1],
          }}
        />
      ))}
    </svg>
  );
};

const Label = ({ children }: { children: ReactNode }) => (
  <span
    data-slot="literal-button-label"
    className="absolute top-full left-1/2 mt-[0.4em] -translate-x-1/2 text-sm font-medium whitespace-nowrap text-[var(--literal-ink,#18181b)]"
  >
    {children}
  </span>
);

interface ButtonOwnProps {
  variant?: ButtonVariant;
}

type LiteralButtonProps = Omit<Toggle.Props, "className" | "children" | keyof ButtonOwnProps> &
  ButtonOwnProps & { className?: string; children?: ReactNode };

const LiteralButton = ({
  className,
  variant = "primary",
  pressed,
  defaultPressed = false,
  onPressedChange,
  onClick,
  children,
  ...props
}: LiteralButtonProps) => {
  const [inner, setInner] = useState(defaultPressed);
  const stitched = pressed ?? inner;
  const [scope, press] = usePress();

  return (
    <Toggle
      data-slot="literal-button"
      data-variant={variant}
      aria-label={children === undefined ? `${variant} sewing button` : undefined}
      className={cn(OBJECT, className)}
      {...props}
      pressed={stitched}
      onPressedChange={(next, details) => {
        setInner(next);
        onPressedChange?.(next, details);
      }}
      onClick={(event) => {
        onClick?.(event);

        if (!event.defaultPrevented) {
          press();
        }
      }}
    >
      <span ref={scope} className="block size-full">
        <ButtonFace variant={variant} stitched={stitched} />
      </span>
      {children !== undefined && <Label>{children}</Label>}
    </Toggle>
  );
};

type LiteralPushButtonProps = Omit<Button.Props, "className" | "children" | keyof ButtonOwnProps> &
  ButtonOwnProps & { className?: string; children?: ReactNode };

const LiteralPushButton = ({
  className,
  variant = "ghost",
  onClick,
  children,
  ...props
}: LiteralPushButtonProps) => {
  const [stitched, setStitched] = useState(false);
  const [scope, press] = usePress();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(
    () => () => {
      clearTimeout(timer.current);
    },
    [],
  );

  return (
    <Button
      data-slot="literal-push-button"
      data-variant={variant}
      aria-label={children === undefined ? `${variant} sewing button` : undefined}
      className={cn(OBJECT, className)}
      {...props}
      onClick={(event) => {
        onClick?.(event);

        if (!event.defaultPrevented) {
          press();
          setStitched(true);
          clearTimeout(timer.current);
          timer.current = setTimeout(() => {
            setStitched(false);
          }, 650);
        }
      }}
    >
      <span ref={scope} className="block size-full">
        <ButtonFace variant={variant} stitched={stitched} />
      </span>
      {children !== undefined && <Label>{children}</Label>}
    </Button>
  );
};

export { LiteralButton, LiteralPushButton };

export type { ButtonVariant, LiteralButtonProps, LiteralPushButtonProps };
