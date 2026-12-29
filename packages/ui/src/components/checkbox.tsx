"use client";

import { Checkbox as CheckboxPrimitive } from "@base-ui/react/checkbox";

import { cn } from "cn";

const checkControlClassname = cn(
  "peer group/check relative size-4 shrink-0 rounded-[4px] border border-input bg-card dark:bg-input/30 transition-colors outline-none",
  "after:absolute after:-inset-x-3 after:-inset-y-2",
  "focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50",
  "data-disabled:cursor-not-allowed data-disabled:opacity-50 group-has-disabled/field:opacity-50",
  "aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40",
  "hover:border-muted-foreground/60 group-data-selected/command-item:border-muted-foreground/60",
);

const checkIndicatorClassname =
  "absolute inset-0 grid place-content-center text-primary-foreground";

const CheckMark = () => (
  <svg
    width={14}
    height={14}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={3}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path
      d="M6 12L10 16L18 8"
      pathLength={1}
      className="[stroke-dasharray:1] [stroke-dashoffset:1] transition-[stroke-dashoffset] duration-150 ease-out group-data-checked/check:[stroke-dashoffset:0]"
    />
  </svg>
);

const Checkbox = ({ className, ...props }: CheckboxPrimitive.Root.Props) => (
  <CheckboxPrimitive.Root
    data-slot="checkbox"
    className={cn(
      checkControlClassname,
      "data-checked:border-primary data-checked:bg-primary dark:data-checked:bg-primary",
      className,
    )}
    {...props}
  >
    <CheckboxPrimitive.Indicator
      data-slot="checkbox-indicator"
      keepMounted
      className={checkIndicatorClassname}
    >
      <CheckMark />
    </CheckboxPrimitive.Indicator>
  </CheckboxPrimitive.Root>
);

export { Checkbox, checkControlClassname, checkIndicatorClassname };
