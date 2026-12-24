"use client";

import { useRef, useState } from "react";
import type { ReactNode } from "react";
import { cn } from "cn";

import { useSplitter } from "./use-splitter.ts";

type Side = "left" | "right";

interface ResizeHandleProps {
  side: Side;
  width: number;
  minWidth: number;
  maxWidth: number;
  onWidthChange: (width: number) => void;
  onDrag: (width: number) => void;
  onDraggingChange: (dragging: boolean) => void;
}

const ResizeHandle = ({
  side,
  width,
  minWidth,
  maxWidth,
  onWidthChange,
  onDrag,
  onDraggingChange,
}: ResizeHandleProps) => {
  const { props } = useSplitter({
    axis: "x",
    keys:
      side === "left"
        ? { grow: "ArrowLeft", shrink: "ArrowRight", step: 16 }
        : { grow: "ArrowRight", shrink: "ArrowLeft", step: 16 },
    label: `Resize preview from the ${side}`,
    max: maxWidth,
    measure: (handle) => handle.parentElement?.offsetWidth ?? width,
    min: minWidth,
    onDrag,
    onDraggingChange,
    onResize: onWidthChange,
    scale: 2,
    sign: side === "left" ? -1 : 1,
    size: width,
  });

  return (
    <div
      {...props}
      className={cn(
        "group absolute top-1/2 hidden h-20 w-4 -translate-y-1/2 cursor-ew-resize touch-none place-items-center outline-none md:grid",
        side === "left" ? "-left-1.5 -translate-x-1/2" : "-right-1.5 translate-x-1/2",
      )}
    >
      <span
        aria-hidden
        className="bg-muted-foreground/25 group-hover:bg-primary group-focus-visible:bg-primary group-data-dragging:bg-primary ease-out-quint h-16 w-1 scale-y-50 rounded-full transition-[scale,background-color] duration-300 group-hover:scale-y-100 group-focus-visible:scale-y-100 group-data-dragging:scale-y-100 motion-reduce:transition-none"
      />
    </div>
  );
};

interface ResizableProps {
  width: number;
  minWidth: number;
  maxWidth: number;
  onWidthChange: (width: number) => void;
  className?: string;
  children: ReactNode;
}

/**
 * A box centred in its parent, resized from either side; it grows on both sides at once. A
 * drag writes the width to the box itself, and `onWidthChange` hears only where it ended.
 */
export const Resizable = ({
  width,
  minWidth,
  maxWidth,
  onWidthChange,
  className,
  children,
}: ResizableProps) => {
  const box = useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = useState(false);

  const onDrag = (next: number) => {
    box.current?.style.setProperty("width", `${next}px`);
  };

  const handle = (side: Side) => (
    <ResizeHandle
      side={side}
      width={width}
      minWidth={minWidth}
      maxWidth={maxWidth}
      onWidthChange={onWidthChange}
      onDrag={onDrag}
      onDraggingChange={setDragging}
    />
  );

  return (
    <div ref={box} className={cn("relative max-w-full", className)} style={{ width }}>
      {handle("left")}
      <div className={cn("h-full w-full", dragging && "pointer-events-none")}>{children}</div>
      {handle("right")}
    </div>
  );
};
