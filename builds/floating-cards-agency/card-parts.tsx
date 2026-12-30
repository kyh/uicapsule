"use client";

import type { ComponentProps } from "react";
import { cva } from "class-variance-authority";
import type { VariantProps } from "class-variance-authority";
import { motion, useReducedMotion } from "motion/react";
import { cn } from "cn";

import { FloatingCard } from "./floating-cards";

const cardTone = cva("text-[#111] max-md:w-43 max-md:p-4", {
  defaultVariants: { palette: "pastel", tone: "plain" },
  compoundVariants: [
    { className: "bg-[#e0f2fe] [--chip:#bae6fd]", palette: "pastel", tone: "sky" },
    { className: "bg-[#ffe8d6] [--chip:#fed7aa]", palette: "pastel", tone: "peach" },
    { className: "bg-[#d7f1e1] [--chip:#bbf7d0]", palette: "pastel", tone: "mint" },
    { className: "bg-[#f3e8ff] [--chip:#e9d5ff]", palette: "pastel", tone: "lilac" },
    { className: "bg-[#a9dcff] [--chip:#d7efff]", palette: "sorbet", tone: "sky" },
    { className: "bg-[#ffc48f] [--chip:#ffe3c7]", palette: "sorbet", tone: "peach" },
    { className: "bg-[#9fe6bd] [--chip:#d3f6e0]", palette: "sorbet", tone: "mint" },
    { className: "bg-[#d5b8ff] [--chip:#ecdfff]", palette: "sorbet", tone: "lilac" },
    { className: "bg-white [--chip:#bae6fd]", palette: "paper", tone: "sky" },
    { className: "bg-white [--chip:#fed7aa]", palette: "paper", tone: "peach" },
    { className: "bg-white [--chip:#bbf7d0]", palette: "paper", tone: "mint" },
    { className: "bg-white [--chip:#e9d5ff]", palette: "paper", tone: "lilac" },
  ],
  variants: {
    palette: { paper: "", pastel: "", sorbet: "" },
    tone: { lilac: "", mint: "", peach: "", plain: "bg-white [--chip:#f0f0f0]", sky: "" },
  },
});

export type CardPalette = NonNullable<VariantProps<typeof cardTone>["palette"]>;

export interface AgencyCardProps extends VariantProps<typeof cardTone> {
  body?: string;
  tag: string;
  title: string;
}

/** A labelled service card. Children sit under the copy; `lead` content goes above it with `order-first`. */
export const AgencyCard = ({
  body,
  children,
  palette,
  tag,
  title,
  tone,
  className,
  ...props
}: AgencyCardProps &
  Omit<ComponentProps<typeof FloatingCard>, "label" | "title" | keyof AgencyCardProps>) => (
  <FloatingCard
    data-slot="agency-card"
    className={cn(cardTone({ palette, tone }), className)}
    label={title}
    {...props}
  >
    <p className="mb-4 w-fit rounded-full bg-(--chip) px-3 py-1 text-[10px] leading-3 font-semibold tracking-[0.05em] uppercase max-md:mb-2.5 max-md:px-2.5">
      {tag}
    </p>
    <h2 className="mb-2 text-lg leading-[1.3] font-semibold max-md:text-[15px]">{title}</h2>
    <div className="flex flex-col">
      {body !== undefined && (
        <p className="text-[13px] leading-normal text-[#5f5f5f] max-md:text-xs">{body}</p>
      )}
      {children}
    </div>
  </FloatingCard>
);

export interface GrowthCurveProps {
  color?: string;
  /** Each new number draws the curve again. */
  redraw?: number;
}

export const GrowthCurve = ({
  color = "#0ea5e9",
  redraw = 0,
  className,
  ...props
}: GrowthCurveProps & Omit<ComponentProps<"svg">, "children" | keyof GrowthCurveProps>) => {
  const calm = useReducedMotion() ?? false;

  return (
    <svg
      aria-hidden="true"
      data-slot="growth-curve"
      className={cn("mt-3 h-10 w-full overflow-visible", className)}
      preserveAspectRatio="none"
      viewBox="0 0 192 40"
      {...props}
    >
      <motion.path
        key={redraw}
        animate={{ strokeDashoffset: 0 }}
        d="M2 40Q48 35 96 20T190 5"
        fill="none"
        initial={redraw > 0 && !calm ? { strokeDashoffset: 1 } : false}
        pathLength={1}
        stroke={color}
        strokeDasharray="1 2"
        strokeLinecap="round"
        strokeWidth="3"
        transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
      />
    </svg>
  );
};

export interface LiveStatProps {
  badge: string;
  value: number;
}

export const LiveStat = ({
  badge,
  value,
  className,
  ...props
}: LiveStatProps & Omit<ComponentProps<"p">, "children" | keyof LiveStatProps>) => {
  const calm = useReducedMotion() ?? false;

  return (
    <p
      data-slot="live-stat"
      className={cn(
        "order-first mt-2 flex items-center gap-2 text-2xl leading-normal font-semibold tabular-nums max-md:mt-0 max-md:text-xl",
        className,
      )}
      {...props}
    >
      <motion.span
        key={value}
        animate={{ y: 0 }}
        initial={calm ? false : { y: -5 }}
        transition={{ bounce: 0.6, type: "spring", visualDuration: 0.25 }}
      >
        +{value}%
      </motion.span>
      <span className="rounded bg-[#ecfdf5] px-1.5 py-0.5 text-xs leading-normal text-[#047857]">
        {badge}
      </span>
    </p>
  );
};
