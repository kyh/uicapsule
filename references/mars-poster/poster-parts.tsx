import { Button } from "@base-ui/react/button";
import { Toggle } from "@base-ui/react/toggle";
import { cva } from "class-variance-authority";
import type { VariantProps } from "class-variance-authority";
import { cn } from "cn";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import type { ComponentProps, ReactNode } from "react";

export const pillVariants = cva(
  "cursor-pointer rounded-full empty:hidden border-[1.5px] bg-(--paper) px-4 py-1 font-(family-name:--sans) text-[14.4px] leading-[17px] font-bold whitespace-nowrap uppercase underline underline-offset-2 outline-0 outline-offset-2 transition-[background-color,color,scale] duration-300 focus-visible:outline-2 active:scale-97 @max-[640px]:px-3 @max-[640px]:text-[11.5px] pointer-coarse:py-2",
  {
    defaultVariants: { tone: "ink" },
    variants: {
      tone: {
        accent:
          "border-(--rust) text-(--rust) outline-(--rust) hover:bg-(--rust) hover:text-(--paper) data-pressed:border-(--forest) data-pressed:bg-(--forest) data-pressed:text-(--paper) data-pressed:outline-(--forest)",
        ink: "border-(--ink) text-(--ink) outline-(--ink) hover:bg-(--ink) hover:text-(--paper)",
      },
    },
  },
);

type PillTone = VariantProps<typeof pillVariants>;

export const Pill = ({ className, tone, ...props }: ComponentProps<typeof Button> & PillTone) => (
  <Button {...props} className={cn(pillVariants({ tone }), className)} data-slot="mars-pill" />
);

export const PillToggle = ({
  className,
  tone,
  ...props
}: ComponentProps<typeof Toggle> & PillTone) => (
  <Toggle {...props} className={cn(pillVariants({ tone }), className)} data-slot="mars-pill" />
);

/** Swaps its text like a departure board: the old line drops out as the new one follows it in. */
export const Roll = ({ children }: { children: string }) => {
  const reduced = useReducedMotion() ?? false;
  const travel = reduced ? 0 : "100%";

  return (
    <span className="relative inline-flex overflow-hidden align-bottom">
      <AnimatePresence initial={false} mode="popLayout">
        <motion.span
          key={children}
          animate={{ opacity: 1, y: 0 }}
          className="whitespace-nowrap"
          exit={{ opacity: 0, y: reduced ? 0 : "-100%" }}
          initial={{ opacity: 0, y: travel }}
          transition={{ bounce: 0, type: "spring", visualDuration: 0.32 }}
        >
          {children}
        </motion.span>
      </AnimatePresence>
    </span>
  );
};

export interface FigureLine {
  label: string;
  value: string;
}

interface FiguresProps {
  children: ReactNode;
  lines: FigureLine[];
}

export const Figures = ({
  children,
  className,
  lines,
  ...props
}: FiguresProps & Omit<ComponentProps<"div">, keyof FiguresProps>) => (
  <div
    {...props}
    data-slot="mars-figures"
    className={cn(
      "absolute z-20 font-(family-name:--mono) text-[10.4px] leading-[1.4] text-(--ink) uppercase",
      className,
    )}
  >
    <dl>
      {lines.map((line) => (
        <div key={line.label} className="whitespace-nowrap">
          <dt className="inline">{line.label}: </dt>
          <dd className="inline">
            <Roll>{line.value}</Roll>
          </dd>
        </div>
      ))}
    </dl>
    <div className="mt-[1.4em]">{children}</div>
  </div>
);
