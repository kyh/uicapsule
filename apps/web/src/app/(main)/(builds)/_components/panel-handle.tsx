"use client";

import { useState } from "react";
import type { PointerEvent } from "react";
import { motion, useReducedMotion, useSpring } from "motion/react";
import { cn } from "cn";

import { PANEL_BOUNDS } from "./panel-layout-state.ts";
import type { PanelAction, PanelId } from "./panel-layout-state.ts";
import { useSplitter } from "./use-splitter.ts";
import type { SplitterGeometry } from "./splitter.ts";

const GRIP_SPRING = { damping: 49, mass: 1, stiffness: 600 };
const GRIP_HALF = 16;

const GRIP_SCALE = { damping: 30, stiffness: 400, type: "spring" } as const;

const GRIP_TRANSITION = {
  opacity: { duration: 0.15, ease: "easeOut" },
  scaleX: GRIP_SCALE,
  scaleY: GRIP_SCALE,
} as const;

const GRIP_CLASS = {
  code: "bottom-1/2 left-0 mb-0.75 h-1 w-8",
  info: "top-0 left-1/2 ml-0.75 h-8 w-1",
  props: "top-0 right-1/2 mr-0.75 h-8 w-1",
} satisfies Record<PanelId, string>;

const LABEL = {
  code: "Resize the code panel",
  info: "Resize the details panel",
  props: "Resize the props panel",
} satisfies Record<PanelId, string>;

const GEOMETRY = {
  code: { axis: "y", keys: { grow: "ArrowUp", shrink: "ArrowDown", step: 24 }, sign: -1 },
  info: { axis: "x", keys: { grow: "ArrowRight", shrink: "ArrowLeft", step: 24 }, sign: 1 },
  props: { axis: "x", keys: { grow: "ArrowLeft", shrink: "ArrowRight", step: 24 }, sign: -1 },
} satisfies Record<PanelId, Omit<SplitterGeometry, "min" | "max">>;

interface PanelHandleProps {
  panel: PanelId;
  size: number;
  dispatch: (action: PanelAction) => void;
  onDrag: (size: number) => void;
  onDraggingChange: (dragging: boolean) => void;
  className?: string;
}

export const PanelHandle = ({
  panel,
  size,
  dispatch,
  onDrag,
  onDraggingChange,
  className,
}: PanelHandleProps) => {
  const [hovered, setHovered] = useState(false);
  const reducedMotion = useReducedMotion();
  const grip = useSpring(0, GRIP_SPRING);
  const vertical = panel !== "code";

  const splitter = useSplitter({
    ...GEOMETRY[panel],
    label: LABEL[panel],
    max: PANEL_BOUNDS[panel].max,
    min: PANEL_BOUNDS[panel].min,
    onCollapse: (restore) => {
      dispatch({ panel, size: restore, type: "close" });
    },
    onDrag,
    onDraggingChange,
    onResize: (next) => {
      dispatch({ panel, size: next, type: "resize" });
    },
    size,
  });

  const trackGrip = (event: PointerEvent<HTMLDivElement>, jump: boolean) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const along = vertical ? event.clientY - rect.top : event.clientX - rect.left;
    const length = vertical ? rect.height : rect.width;
    const next = Math.min(length - GRIP_HALF, Math.max(GRIP_HALF, along));

    if (jump || reducedMotion === true) {
      grip.jump(next);
    } else {
      grip.set(next);
    }
  };

  return (
    <div
      {...splitter.props}
      className={cn(
        "absolute z-20 hidden touch-none outline-none select-none md:block",
        "after:bg-primary after:absolute after:opacity-0 after:transition-opacity after:duration-150 after:ease-out after:content-[''] hover:after:opacity-100 focus-visible:after:opacity-100 data-dragging:after:opacity-100 motion-reduce:after:transition-none",
        vertical
          ? "inset-y-0 w-2 cursor-ew-resize after:inset-y-0 after:left-1/2 after:w-px after:-translate-x-1/2"
          : "inset-x-0 h-2 cursor-ns-resize after:inset-x-0 after:top-1/2 after:h-px after:-translate-y-1/2",
        className,
      )}
      onPointerEnter={(event) => {
        trackGrip(event, true);
        setHovered(true);
      }}
      onPointerLeave={() => {
        setHovered(false);
      }}
      onPointerMove={(event) => {
        trackGrip(event, false);
        splitter.props.onPointerMove(event);
      }}
      onDoubleClick={() => {
        dispatch({ panel, type: "close" });
      }}
    >
      <motion.span
        aria-hidden
        className={cn("bg-primary pointer-events-none absolute rounded-full", GRIP_CLASS[panel])}
        style={
          vertical
            ? { marginTop: -GRIP_HALF, originY: 0.5, y: grip }
            : { marginLeft: -GRIP_HALF, originX: 0.5, x: grip }
        }
        initial={false}
        animate={
          hovered || splitter.dragging
            ? { opacity: 1, scaleX: 1, scaleY: 1 }
            : { opacity: 0, scaleX: vertical ? 1 : 0.6, scaleY: vertical ? 0.6 : 1 }
        }
        transition={GRIP_TRANSITION}
      />
    </div>
  );
};
