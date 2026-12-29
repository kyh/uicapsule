import type { ComponentProps } from "react";
import { cva } from "class-variance-authority";
import type { VariantProps } from "class-variance-authority";

import { CapText } from "#/components/cap-text.tsx";
import { cn } from "cn";

const kbdVariants = cva("font-sans select-none", {
  defaultVariants: { variant: "default" },
  variants: {
    variant: {
      default:
        "bg-card text-muted-foreground inline-flex h-5 min-w-5 items-center justify-center rounded-sm border px-1 text-xs leading-none",
      overlay:
        "grid h-7 min-w-7 place-items-center rounded-md bg-white/15 px-1.5 text-sm text-white",
      plain: "text-muted-foreground text-xs",
    },
  },
});

const Kbd = ({
  className,
  children,
  variant,
  ...props
}: ComponentProps<"kbd"> & VariantProps<typeof kbdVariants>) => (
  <kbd data-slot="kbd" className={cn(kbdVariants({ variant }), className)} {...props}>
    <CapText>{children}</CapText>
  </kbd>
);

export { Kbd };
