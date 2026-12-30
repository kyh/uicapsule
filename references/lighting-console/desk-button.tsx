"use client";

import type { ComponentProps } from "react";
import { Button } from "@base-ui/react/button";
import { cva } from "class-variance-authority";
import type { VariantProps } from "class-variance-authority";
import { cn } from "cn";

export const deskButtonVariants = cva(
  "relative flex shrink-0 cursor-pointer items-center justify-center bg-[#f0f0f2] text-[14px] leading-none text-[#333] shadow-[0_3px_0_#c2c2c4,0_4px_4px_rgb(0_0_0/0.15)] outline-0 transition-[translate,box-shadow,color,background-color] duration-75 before:absolute before:inset-[10%] before:rounded-[inherit] before:bg-linear-135 before:from-black/[0.03] before:to-white/20 hover:bg-[#f7f7f8] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#1e3246] active:translate-y-[3px] active:shadow-[0_0_0_#c2c2c4,inset_0_2px_4px_rgb(0_0_0/0.1)] data-active:translate-y-[2px] data-active:text-(--accent) data-active:shadow-[0_1px_0_#c2c2c4,inset_0_1px_3px_rgb(0_0_0/0.12)] data-pressed:translate-y-[2px] data-pressed:text-(--accent) data-pressed:shadow-[0_1px_0_#c2c2c4,inset_0_1px_3px_rgb(0_0_0/0.12)] [&>*]:relative",
  {
    defaultVariants: { size: "key" },
    variants: {
      size: {
        key: "aspect-square h-10 rounded-full max-md:h-auto max-md:w-full max-md:max-w-10 max-md:text-[11px] md:h-12",
        page: "h-10 w-full rounded-md md:h-12",
        small: "size-8 rounded-full",
      },
    },
  },
);

type DeskButtonProps = Omit<ComponentProps<typeof Button>, "className"> &
  VariantProps<typeof deskButtonVariants> & { className?: string };

export const DeskButton = ({ className, size, ...props }: DeskButtonProps) => (
  <Button
    data-slot="desk-button"
    className={cn(deskButtonVariants({ size }), className)}
    {...props}
  />
);
