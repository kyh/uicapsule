import type { ComponentProps } from "react";
import { cn } from "cn";

export const DeskLabel = ({ className, ...props }: ComponentProps<"span">) => (
  <span
    aria-hidden="true"
    data-slot="desk-label"
    className={cn(
      "font-[Courier_New,Courier,monospace] text-[10px] leading-none tracking-[0.5px] text-[#55565a] uppercase [text-shadow:0_1px_0_rgb(255_255_255/0.8)]",
      className,
    )}
    {...props}
  />
);
