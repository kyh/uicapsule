"use client";

import type { ReactNode } from "react";
import { NumberField as NumberFieldPrimitive } from "@base-ui/react/number-field";
import { MinusIcon, PlusIcon } from "lucide-react";

import { cn } from "cn";
import { Button } from "#/components/button.tsx";

const NumberField = ({ className, ...props }: NumberFieldPrimitive.Root.Props) => (
  <NumberFieldPrimitive.Root
    data-slot="number-field"
    className={cn("inline-flex min-w-0 items-center gap-0.5", className)}
    {...props}
  />
);

const NumberFieldInput = ({
  className,
  variant = "default",
  ...props
}: NumberFieldPrimitive.Input.Props & {
  /** `boxed` is a filled box between step buttons; `end` sets the number against the row's edge. */
  variant?: "boxed" | "default" | "end";
}) => (
  <NumberFieldPrimitive.Input
    data-slot="number-field-input"
    className={cn(
      "focus-visible:ring-ring/50 h-6.5 min-w-0 rounded-md bg-transparent px-1 text-xs tabular-nums transition-colors outline-none hover:bg-foreground/5 focus:bg-foreground/10 focus-visible:ring-2",
      variant === "boxed" && "bg-foreground/10 text-center",
      variant === "end" && "text-right",
      className,
    )}
    {...props}
  />
);

const stepButton = (icon: ReactNode) => (
  <Button variant="ghost" size="icon-xs">
    {icon}
  </Button>
);

const NumberFieldDecrement = ({ ...props }: NumberFieldPrimitive.Decrement.Props) => (
  <NumberFieldPrimitive.Decrement
    data-slot="number-field-decrement"
    render={stepButton(<MinusIcon />)}
    {...props}
  />
);

const NumberFieldIncrement = ({ ...props }: NumberFieldPrimitive.Increment.Props) => (
  <NumberFieldPrimitive.Increment
    data-slot="number-field-increment"
    render={stepButton(<PlusIcon />)}
    {...props}
  />
);

export { NumberField, NumberFieldDecrement, NumberFieldIncrement, NumberFieldInput };
