"use client";

import { Toggle as TogglePrimitive } from "@base-ui/react/toggle";
import { cva } from "class-variance-authority";
import type { VariantProps } from "class-variance-authority";

import { CapText } from "#/components/cap-text.tsx";
import { cn } from "cn";

const toggleVariants = cva(
  "group/toggle inline-flex shrink-0 items-center justify-center gap-1.5 text-sm whitespace-nowrap transition-[color,background-color,box-shadow] duration-100 outline-none select-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    defaultVariants: { size: "default", variant: "outline" },
    variants: {
      size: {
        default:
          "control-pad h-(--h) rounded-(--r) px-(--pad-label) [--h:--spacing(8)] [--icon:--spacing(4)] [--px:--spacing(2.25)] [--r:var(--radius-lg)]",
        "icon-xs": "size-6 rounded-sm [&_svg:not([class*='size-'])]:size-3.5",
        swatch: "size-8 rounded-full",
      },
      variant: {
        ghost:
          "hover:bg-foreground/8 hover:text-foreground data-pressed:bg-foreground/10 data-pressed:text-foreground",
        plain: "",
        outline:
          "bg-card shadow-(--surface-outline) hover:shadow-(--surface-outline-hover) data-pressed:bg-primary data-pressed:text-primary-foreground data-pressed:shadow-(--surface-primary)",
      },
    },
  },
);

const Toggle = ({
  className,
  children,
  size,
  variant,
  ...props
}: TogglePrimitive.Props & VariantProps<typeof toggleVariants>) => (
  <TogglePrimitive
    data-slot="toggle"
    className={cn(toggleVariants({ size, variant }), className)}
    {...props}
  >
    <CapText>{children}</CapText>
  </TogglePrimitive>
);

export { Toggle };
