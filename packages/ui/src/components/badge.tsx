"use client";

import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import { cva } from "class-variance-authority";
import type { VariantProps } from "class-variance-authority";

import { CapText } from "#/components/cap-text.tsx";
import { cn } from "cn";

const badgeVariants = cva(
  "focus-visible:ring-ring/50 control-pad inline-flex h-(--h) w-fit shrink-0 items-center justify-center gap-1 rounded-(--r) px-(--pad-label) text-xs font-normal whitespace-nowrap transition-[color,background-color,box-shadow] outline-none focus-visible:ring-3 [&>svg]:pointer-events-none [&>svg]:size-3 [--h:--spacing(5)] [--icon:--spacing(3)] [--px:--spacing(1.5)] [--r:calc(var(--h)/2)]",
  {
    defaultVariants: {
      variant: "default",
    },
    variants: {
      variant: {
        count:
          "bg-secondary [--h:--spacing(4)] [--px:--spacing(1)] text-current shadow-(--surface-badge)",
        default: "bg-primary text-primary-foreground",
        destructive: "bg-destructive/10 text-destructive dark:bg-destructive/20",
        ghost: "hover:bg-muted hover:text-muted-foreground",
        glass: "bg-background/80 text-foreground shadow-(--surface-badge) backdrop-blur-sm",
        link: "text-primary underline-offset-4 hover:underline",
        outline: "bg-card text-foreground shadow-(--surface-badge)",
        overlay: "bg-black/65 text-white tabular-nums",
        secondary: "bg-secondary text-muted-foreground shadow-(--surface-badge)",
      },
    },
  },
);

const Badge = ({
  className,
  children,
  variant = "default",
  render,
  ...props
}: useRender.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) =>
  useRender({
    defaultTagName: "span",
    props: mergeProps<"span">(
      {
        children: <CapText>{children}</CapText>,
        className: cn(badgeVariants({ variant }), className),
      },
      props,
    ),
    render,
    state: {
      slot: "badge",
      variant,
    },
  });

export { Badge, badgeVariants };
