"use client";

import type { ComponentProps } from "react";
import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { Menu } from "@base-ui/react/menu";
import { cva } from "class-variance-authority";
import type { VariantProps } from "class-variance-authority";
import { cn } from "cn";
import "../spreadsheet.css";

type Styled<Props> = Omit<Props, "className"> & { className?: string };

const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-full text-sm font-medium outline-none transition-colors hover:bg-(--muted) focus-visible:ring-2 focus-visible:ring-(--ring) disabled:opacity-50",
  {
    defaultVariants: {
      size: "sm",
      variant: "outline",
    },
    variants: {
      size: {
        icon: "size-9",
        sm: "h-8 px-2.5",
      },
      variant: {
        ghost: "",
        outline: "border border-(--border) bg-(--background) shadow-xs",
      },
    },
  },
);

export const Button = ({
  className,
  variant = "outline",
  size = "sm",
  ...props
}: Styled<ButtonPrimitive.Props> & VariantProps<typeof buttonVariants>) => (
  <ButtonPrimitive
    data-slot="button"
    className={cn(buttonVariants({ className, size, variant }))}
    {...props}
  />
);

export const Input = ({ className, ...props }: ComponentProps<"input">) => (
  <input
    data-slot="input"
    className={cn(
      "h-9 w-full rounded-md border border-(--input) bg-transparent px-2.5 py-1 text-sm outline-none focus-visible:ring-2 focus-visible:ring-(--ring)",
      className,
    )}
    {...props}
  />
);

export const DropdownMenu = (props: Menu.Root.Props) => (
  <Menu.Root data-slot="dropdown-menu" {...props} />
);

export const DropdownMenuTrigger = (props: Menu.Trigger.Props) => (
  <Menu.Trigger data-slot="dropdown-menu-trigger" {...props} />
);

export const DropdownMenuContent = ({
  className,
  align = "start",
  ...props
}: Styled<Menu.Popup.Props> & Pick<Menu.Positioner.Props, "align">) => (
  <Menu.Portal>
    <Menu.Positioner align={align} sideOffset={4} className="spreadsheet isolate z-50">
      <Menu.Popup
        data-slot="dropdown-menu-content"
        className={cn(
          "min-w-32 rounded-md bg-(--popover) p-1 text-(--popover-foreground) shadow-md ring-1 ring-(--foreground)/10 outline-none",
          className,
        )}
        {...props}
      />
    </Menu.Positioner>
  </Menu.Portal>
);

export const DropdownMenuItem = ({ className, ...props }: Styled<Menu.Item.Props>) => (
  <Menu.Item
    data-slot="dropdown-menu-item"
    className={cn(
      "flex cursor-default items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-none select-none data-highlighted:bg-(--accent) data-disabled:opacity-50",
      className,
    )}
    {...props}
  />
);
