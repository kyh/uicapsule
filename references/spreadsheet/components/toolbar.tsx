"use client";

import type { ComponentProps } from "react";
import { Button } from "./ui";
import { cn } from "cn";

export type ToolbarProps = ComponentProps<"div">;

export const Toolbar = ({ className, ...props }: ToolbarProps) => (
  <div data-slot="toolbar" className={cn("flex items-center gap-2 p-2", className)} {...props} />
);

export type ToolbarButtonProps = ComponentProps<typeof Button>;

export const ToolbarButton = (props: ToolbarButtonProps) => (
  <Button data-slot="toolbar-button" size="sm" variant="outline" {...props} />
);
