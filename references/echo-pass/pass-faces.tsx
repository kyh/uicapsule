"use client";

import type { ReactNode } from "react";
import { motion, useTransform } from "motion/react";
import type { MotionValue } from "motion/react";
import { ArrowDownIcon, CirclePlusIcon } from "lucide-react";
import { cn } from "cn";

import { EchoType, TITLE_TYPE, titleSize } from "./echo-type";
import type { EchoSettings, EchoTitle } from "./echo-type";

const DOTS = 22;
const STACK = [0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0] as const;

const SANS = "[font-family:Helvetica,Arial,sans-serif]";

const inUnits = (value: number) => `calc(${value / 4.8} * 1cqw)`;

export interface PassCopy {
  title: EchoTitle;
  numbers: readonly [string, string];
  heading: string;
  body: string;
  details: readonly string[];
  code: string;
  stub: string;
  backNote: string;
  image: string;
}

interface FaceProps extends EchoSettings {
  copy: PassCopy;
  hasAccess: boolean;
  lean: MotionValue<number>;
}

const Face = ({
  children,
  lean,
  className,
  ...props
}: {
  children: ReactNode;
  lean: MotionValue<number>;
  className?: string;
  "aria-hidden"?: boolean;
}) => {
  const shine = useTransform(lean, [-40, 40], ["-60%", "60%"]);
  const glare = useTransform(lean, [-40, -4, 4, 40], [0.5, 0, 0, 0.5]);

  return (
    <div
      {...props}
      className={cn(
        "absolute inset-0 overflow-hidden rounded-[calc(var(--spacing)*8)] backface-hidden",
        className,
      )}
    >
      {children}
      <motion.span
        aria-hidden
        className="pointer-events-none absolute -inset-1/2 bg-linear-105 from-transparent from-40% via-white/70 via-50% to-transparent to-60%"
        style={{ opacity: glare, x: shine }}
      />
      <span
        aria-hidden
        className="absolute top-2 left-1/2 h-2.5 w-17 -translate-x-1/2 rounded-full bg-(--echo-pass-stage) shadow-[inset_0_1px_2px_rgb(0_0_0/0.8),0_1px_0_rgb(255_255_255/0.35)]"
      />
    </div>
  );
};

const Dots = () => (
  <div aria-hidden className="flex justify-between">
    {Array.from({ length: DOTS }, (_, index) => (
      <span key={index} className="size-1.5 rounded-full bg-current" />
    ))}
  </div>
);

const Stub = ({ text, className }: { text: string; className?: string }) => (
  <div className={cn("flex w-15 shrink-0 flex-col items-center justify-between py-7", className)}>
    <ArrowDownIcon aria-hidden className="size-5" strokeWidth={1.25} />
    <span className="[font-family:Syne,ui-sans-serif,sans-serif] text-[length:calc(var(--spacing)*4.6)] font-bold tracking-[0.11em] whitespace-nowrap uppercase [writing-mode:vertical-rl]">
      {text}
    </span>
    <span className="flex flex-col items-center gap-4">
      <ArrowDownIcon aria-hidden className="size-5" strokeWidth={1.25} />
      <CirclePlusIcon aria-hidden className="size-7.5" strokeWidth={1.25} />
    </span>
  </div>
);

const Disc = ({ hasAccess, className }: { hasAccess: boolean; className: string }) => (
  <motion.span
    aria-hidden
    className={cn("absolute rounded-full bg-(--echo-pass-accent)", className)}
    animate={{ scale: hasAccess ? 1.3 : 1 }}
    transition={{ bounce: 0.55, type: "spring", visualDuration: 0.4 }}
  />
);

const Barcode = ({ code }: { code: string }) => (
  <div>
    <div className="h-15 bg-[repeating-linear-gradient(90deg,currentColor_0_0.417cqw,transparent_0.417cqw_0.833cqw,currentColor_0.833cqw_1.667cqw,transparent_1.667cqw_1.875cqw)]" />
    <p className="mt-1.5 text-center text-[length:calc(var(--spacing)*2.4)] leading-none tracking-[0.4em]">
      {code}
    </p>
  </div>
);

export const PassFront = ({ copy, hasAccess, lean, ...echo }: FaceProps) => {
  const drift = useTransform(lean, [-40, 40], ["-6%", "6%"]);
  const float = useTransform(lean, [-40, 40], ["-45%", "45%"]);

  return (
    <Face lean={lean} className="flex bg-(--echo-pass-paper) text-(--echo-pass-ink)">
      <svg
        aria-hidden
        viewBox="0 0 200 200"
        preserveAspectRatio="none"
        className="absolute bottom-0 left-0 h-75 w-105 opacity-40"
        fill="none"
        stroke="currentColor"
        strokeWidth="0.6"
      >
        <path d="M0 100C50 150 50 50 100 100S150 50 200 100" vectorEffect="non-scaling-stroke" />
        <path d="M0 120C40 80 80 180 120 100S180 20 200 80" vectorEffect="non-scaling-stroke" />
      </svg>
      <div
        className={cn(
          SANS,
          "relative flex w-105 shrink-0 flex-col border-r-2 border-dashed border-current p-6",
        )}
      >
        <div
          data-slot="echo-pass-portal"
          className="relative h-90 shrink-0 overflow-hidden rounded-[calc(var(--spacing)*5)] bg-[linear-gradient(160deg,#777,#111_55%,#999)]"
        >
          {copy.image === "" ? null : (
            <motion.img
              alt=""
              src={copy.image}
              draggable={false}
              className={cn(
                "absolute -inset-x-[7%] top-0 h-full w-[114%] max-w-none object-cover opacity-85 transition-[filter] duration-500",
                hasAccess
                  ? "contrast-100 grayscale-0"
                  : "contrast-120 grayscale group-hover:contrast-100 group-hover:grayscale-0",
              )}
              style={{ x: drift }}
            />
          )}
          <motion.span className="absolute top-3.5 right-10 size-15" style={{ x: float }}>
            <Disc hasAccess={hasAccess} className="inset-0" />
          </motion.span>
        </div>
        <div className="mt-6 flex h-12 items-center justify-between text-[length:calc(var(--spacing)*12)] leading-none font-light tracking-[-0.042em] tabular-nums">
          <span>{copy.numbers[0]}</span>
          <span>{copy.numbers[1]}</span>
        </div>
        <Disc hasAccess={hasAccess} className="top-117.5 -right-2.5 size-10" />
        <h2
          className={cn(
            TITLE_TYPE,
            "relative z-10 mt-2.5 flex h-29 scale-y-90 flex-col justify-center",
          )}
          style={{ fontSize: inUnits(titleSize(copy.title)) }}
        >
          <span>{copy.title[0]} </span>
          <span>{copy.title[1]}</span>
        </h2>
        <div className="mt-5">
          <Dots />
        </div>
        <div className="mt-3 flex items-start justify-between">
          <p className="flex items-baseline whitespace-nowrap">
            <span className="-ml-1 [font-family:Italianno,cursive] text-[length:calc(var(--spacing)*14)] leading-[0.75]">
              {copy.heading.slice(0, 1)}
            </span>
            <span className="ml-1 text-[length:calc(var(--spacing)*6)] leading-none tracking-[0.08em] uppercase">
              {copy.heading.slice(1)}
            </span>
          </p>
          <p className="text-right text-[length:calc(var(--spacing)*2.25)] leading-[1.2] uppercase">
            {copy.details.map((line) => (
              <span key={line} className="block">
                {line}
              </span>
            ))}
          </p>
        </div>
        <p className="mt-3.5 line-clamp-4 text-justify text-[length:calc(var(--spacing)*2.65)] leading-[1.38] font-medium uppercase">
          {copy.body}
        </p>
        <div className="mt-auto">
          <Barcode code={copy.code} />
        </div>
      </div>
      <Stub text={copy.stub} />
      <Disc hasAccess={hasAccess} className="-bottom-5 -left-5 size-20" />
      <EchoType
        {...echo}
        title={copy.title}
        isSounding={hasAccess}
        className="[--echo-ground:var(--echo-pass-paper)] [--echo-line:var(--echo-pass-ink)]"
      />
    </Face>
  );
};

export const PassBack = ({ copy, hasAccess, lean, delay = 0.11 }: FaceProps) => (
  <Face
    aria-hidden
    lean={lean}
    className="flex rotate-y-180 bg-(--echo-pass-ink) text-(--echo-pass-paper)"
  >
    <Stub text={copy.stub} className="border-r-2 border-dashed border-current" />
    <div className={cn(SANS, "relative flex min-w-0 flex-1 flex-col p-6 pt-10")}>
      <div
        className={cn(TITLE_TYPE, "scale-y-90")}
        style={{ fontSize: inUnits(titleSize(copy.title)) }}
      >
        {STACK.map((word, row) => {
          const isCenter = row === 4 || row === 5;

          return (
            <span
              key={row}
              className="relative block text-(--echo-pass-ink) [-webkit-text-stroke:2.2px_var(--echo-pass-paper)] [paint-order:stroke_fill]"
            >
              {copy.title[word]}
              <motion.span
                aria-hidden
                className="absolute inset-0 text-(--echo-pass-paper)"
                initial={false}
                animate={{ opacity: isCenter || hasAccess ? 1 : 0 }}
                transition={{ delay: Math.abs(row - 4.5) * delay, duration: 0.25 }}
              >
                {copy.title[word]}
              </motion.span>
            </span>
          );
        })}
      </div>
      <div className="mt-auto">
        <Dots />
      </div>
      <p className="mt-5 pr-10 text-justify text-[length:calc(var(--spacing)*2.65)] leading-[1.38] font-medium uppercase">
        {copy.backNote}
      </p>
    </div>
    <Disc hasAccess={hasAccess} className="-right-5 -bottom-5 size-20" />
    <Disc hasAccess={hasAccess} className="top-117.5 left-10 size-10" />
  </Face>
);
