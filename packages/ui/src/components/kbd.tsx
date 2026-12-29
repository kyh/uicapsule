import type { ComponentProps } from "react";

import { cn } from "cn";

const Kbd = ({ className, ...props }: ComponentProps<"kbd">) => (
  <kbd
    data-slot="kbd"
    className={cn(
      "bg-card text-muted-foreground inline-flex h-5 min-w-5 items-center justify-center rounded-sm border px-1 font-sans text-xs leading-none select-none",
      className,
    )}
    {...props}
  />
);

export { Kbd };
