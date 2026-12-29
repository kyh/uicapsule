import { Button as ButtonPrimitive } from "@base-ui/react/button";

import { cn } from "cn";

/** One tile of a gallery with hairline gaps, pressed as a whole. */
export const TileButton = ({ className, ...props }: ButtonPrimitive.Props) => (
  <ButtonPrimitive
    data-slot="tile-button"
    className={cn(
      "bg-background group flex flex-col justify-between gap-3 p-3 text-left shadow-[0_0_0_1px_var(--color-border)] outline-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset",
      className,
    )}
    {...props}
  />
);
