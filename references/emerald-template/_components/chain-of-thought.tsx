"use client";

import type { ComponentProps, ReactNode } from "react";
import { memo } from "react";
import { Collapsible as CollapsiblePrimitive } from "@base-ui/react/collapsible";
import { cva } from "class-variance-authority";
import type { VariantProps } from "class-variance-authority";
import { cn } from "cn";
import { BrainIcon, DotIcon } from "lucide-react";

export type ChainOfThoughtProps = CollapsiblePrimitive.Root.Props & { className?: string };

const ChainOfThoughtRoot = ({ className, defaultOpen = false, ...props }: ChainOfThoughtProps) => (
  <CollapsiblePrimitive.Root
    data-slot="chain-of-thought"
    defaultOpen={defaultOpen}
    className={cn("not-prose max-w-prose space-y-4", className)}
    {...props}
  />
);

export const ChainOfThought = memo(ChainOfThoughtRoot);

export type ChainOfThoughtHeaderProps = CollapsiblePrimitive.Trigger.Props & {
  className?: string;
};

const ChainOfThoughtHeaderBase = ({ className, children, ...props }: ChainOfThoughtHeaderProps) => (
  <CollapsiblePrimitive.Trigger
    data-slot="chain-of-thought-header"
    className={cn(
      "text-(--muted-foreground) flex w-full items-center gap-2 text-sm transition-colors",
      className,
    )}
    {...props}
  >
    <BrainIcon className="size-4" />
    <span className="flex-1 text-left">{children ?? "Chain of Thought"}</span>
  </CollapsiblePrimitive.Trigger>
);

export const ChainOfThoughtHeader = memo(ChainOfThoughtHeaderBase);

const chainOfThoughtStepVariants = cva(
  "flex gap-2 text-sm fade-in-0 slide-in-from-top-2 animate-in",
  {
    defaultVariants: {
      status: "complete",
    },
    variants: {
      status: {
        active: "text-emerald-600",
        complete: "text-(--muted-foreground)",
        pending: "text-(--muted-foreground)/50",
      },
    },
  },
);

export type ChainOfThoughtStepProps = ComponentProps<"div"> &
  VariantProps<typeof chainOfThoughtStepVariants> & {
    icon?: ReactNode;
    label: string;
  };

const ChainOfThoughtStepBase = ({
  className,
  icon,
  label,
  status = "complete",
  children,
  ...props
}: ChainOfThoughtStepProps) => (
  <div
    data-slot="chain-of-thought-step"
    data-status={status}
    className={cn(chainOfThoughtStepVariants({ status }), className)}
    {...props}
  >
    <div className="relative mt-0.5">
      {icon ?? <DotIcon className="size-4" />}
      <div className="bg-(--border) absolute top-7 bottom-0 left-1/2 -mx-px w-px" />
    </div>
    <div className="flex-1 space-y-2">
      <div>{label}</div>
      {children}
    </div>
  </div>
);

export const ChainOfThoughtStep = memo(ChainOfThoughtStepBase);

export type ChainOfThoughtContentProps = CollapsiblePrimitive.Panel.Props & {
  className?: string;
};

const ChainOfThoughtContentBase = ({
  className,
  keepMounted = true,
  ...props
}: ChainOfThoughtContentProps) => (
  <CollapsiblePrimitive.Panel
    data-slot="chain-of-thought-content"
    keepMounted={keepMounted}
    className={cn("mt-2 space-y-3 text-(--popover-foreground) outline-none", className)}
    {...props}
  />
);

export const ChainOfThoughtContent = memo(ChainOfThoughtContentBase);

ChainOfThought.displayName = "ChainOfThought";

ChainOfThoughtHeader.displayName = "ChainOfThoughtHeader";

ChainOfThoughtStep.displayName = "ChainOfThoughtStep";

ChainOfThoughtContent.displayName = "ChainOfThoughtContent";
