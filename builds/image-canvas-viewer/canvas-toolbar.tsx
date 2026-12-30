"use client";

import type { ComponentProps, ReactNode } from "react";
import { Toolbar } from "@base-ui/react/toolbar";
import { Tooltip } from "@base-ui/react/tooltip";
import { Minus, Plus } from "lucide-react";
import { cn } from "cn";
import { motion, useTransform } from "motion/react";

import { formatZoom } from "./canvas-math";
import { useViewer } from "./viewer-context";

const FitIcon = () => (
  <svg
    aria-hidden
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeLinecap="round"
    strokeLinejoin="round"
    strokeWidth="2"
    className="size-4.5 [&_path]:transition-transform [&_path]:duration-200 motion-reduce:[&_path]:transition-none"
  >
    <path
      d="M3 9V5a2 2 0 0 1 2-2h4"
      className="group-active/tool:translate-0.5 pointer-fine:group-hover/tool:-translate-px"
    />
    <path
      d="M21 9V5a2 2 0 0 0-2-2h-4"
      className="group-active/tool:-translate-x-0.5 group-active/tool:translate-y-0.5 pointer-fine:group-hover/tool:translate-x-px pointer-fine:group-hover/tool:-translate-y-px"
    />
    <path
      d="M3 15v4a2 2 0 0 0 2 2h4"
      className="group-active/tool:translate-x-0.5 group-active/tool:-translate-y-0.5 pointer-fine:group-hover/tool:-translate-x-px pointer-fine:group-hover/tool:translate-y-px"
    />
    <path
      d="M21 15v4a2 2 0 0 1-2 2h-4"
      className="group-active/tool:-translate-0.5 pointer-fine:group-hover/tool:translate-px"
    />
    <circle cx="12" cy="12" r="1" />
  </svg>
);

interface ToolProps extends ComponentProps<typeof Toolbar.Button> {
  className?: string;
  hint: string;
  shortcut: string;
}

const Tool = ({ children, className, hint, shortcut, ...props }: ToolProps) => (
  <Tooltip.Root>
    <Tooltip.Trigger
      render={
        <Toolbar.Button
          {...props}
          className={cn(
            "group/tool flex h-9 min-w-9 cursor-pointer touch-manipulation items-center justify-center rounded-full transition-[background-color,opacity] duration-150 select-none [-webkit-tap-highlight-color:transparent] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-500 active:bg-slate-900/10 data-disabled:cursor-default data-disabled:bg-transparent data-disabled:opacity-35 pointer-fine:hover:bg-slate-900/5 pointer-fine:active:bg-slate-900/10",
            className,
          )}
        />
      }
    >
      <span className="flex transition-transform duration-150 ease-out group-active/tool:scale-90 group-data-disabled/tool:scale-100 motion-reduce:transition-none">
        {children}
      </span>
    </Tooltip.Trigger>
    <Tooltip.Portal>
      <Tooltip.Positioner side="top" sideOffset={14} className="z-50">
        <Tooltip.Popup className="flex origin-(--transform-origin) items-center gap-2 rounded-md bg-slate-800 px-2 py-1 font-sans text-xs text-white transition-[opacity,scale] duration-150 data-ending-style:scale-95 data-ending-style:opacity-0 data-instant:duration-0 data-starting-style:scale-95 data-starting-style:opacity-0 motion-reduce:transition-none">
          {hint}
          <kbd className="font-sans text-slate-300">{shortcut}</kbd>
        </Tooltip.Popup>
      </Tooltip.Positioner>
    </Tooltip.Portal>
  </Tooltip.Root>
);

const Divider = () => <Toolbar.Separator className="mx-1 h-5 w-px bg-slate-300" />;

interface ImageCanvasToolbarProps extends ComponentProps<typeof Toolbar.Root> {
  /** Extra tools, after the built-in ones. */
  children?: ReactNode;
  className?: string;
}

export const ImageCanvasToolbar = ({ children, className, ...props }: ImageCanvasToolbarProps) => {
  const { atMax, atMin, fit, log, reset, settledZoom, zoomIn, zoomOut } = useViewer();
  const percent = useTransform(log, formatZoom);

  return (
    <Tooltip.Provider delay={500}>
      <Toolbar.Root
        data-slot="image-canvas-toolbar"
        aria-label="Zoom"
        className={cn(
          "absolute bottom-8 left-1/2 z-10 flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-slate-200 bg-white/90 px-3 py-2 text-slate-700 shadow-[0_10px_24px_-6px_rgb(15_23_42/0.16),0_3px_8px_-3px_rgb(15_23_42/0.12)] backdrop-blur-md",
          className,
        )}
        {...props}
      >
        <Tool aria-label="Zoom out" hint="Zoom out" shortcut="−" disabled={atMin} onClick={zoomOut}>
          <Minus className="size-5" />
        </Tool>
        <Divider />
        <Tool
          aria-label={`${settledZoom}, reset to 100%`}
          hint="Reset zoom"
          shortcut="1"
          onClick={reset}
          className="w-17 text-sm font-medium tabular-nums"
        >
          <motion.span>{percent}</motion.span>
        </Tool>
        <Divider />
        <Tool aria-label="Zoom in" hint="Zoom in" shortcut="+" disabled={atMax} onClick={zoomIn}>
          <Plus className="size-5" />
        </Tool>
        <Divider />
        <Tool aria-label="Fit to view" hint="Fit to view" shortcut="0" onClick={fit}>
          <FitIcon />
        </Tool>
        {children}
      </Toolbar.Root>
    </Tooltip.Provider>
  );
};
