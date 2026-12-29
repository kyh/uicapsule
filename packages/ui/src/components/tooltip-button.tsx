"use client";

import type { ComponentProps, ReactNode } from "react";

import { cn } from "cn";
import { Button } from "#/components/button.tsx";
import { Tooltip, TooltipContent, TooltipTrigger } from "#/components/tooltip.tsx";

/** An icon button named by its tooltip. `pressed` makes it a toggle and tints it while on. */
export const TooltipButton = ({
  label,
  pressed,
  side = "bottom",
  className,
  children,
  ...props
}: Omit<ComponentProps<typeof Button>, "children"> & {
  label: string;
  pressed?: boolean;
  side?: "top" | "bottom";
  children: ReactNode;
}) => (
  <Tooltip>
    <TooltipTrigger
      render={
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={label}
          aria-pressed={pressed}
          className={cn(
            "text-muted-foreground aria-pressed:bg-foreground/8 aria-pressed:text-foreground",
            className,
          )}
          {...props}
        />
      }
    >
      {children}
    </TooltipTrigger>
    <TooltipContent side={side}>{label}</TooltipContent>
  </Tooltip>
);
