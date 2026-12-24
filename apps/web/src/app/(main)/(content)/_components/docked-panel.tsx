"use client";

import { useRef, useState } from "react";
import type { ReactNode, RefObject } from "react";
import { cn } from "cn";

import { PanelHandle } from "./panel-handle.tsx";
import { dispatchPanel, releasePanel } from "./panel-layout.ts";
import { PANEL_BOUNDS } from "./panel-layout-state.ts";
import type { PanelAction, PanelId, PanelState } from "./panel-layout-state.ts";

/**
 * Slides an element with the panels: it moves only on the change that opened or closed one, never
 * on a resize. Whatever slides together uses this one class, so it stays in step.
 */
export const PANEL_SLIDE =
  "transition-none duration-300 ease-out-quint in-data-sliding:transition-[translate]";

const PANEL_CLASS = {
  code: {
    body: "inset-x-0 bottom-0 h-(--code-size) max-h-(--code-max) translate-y-[calc(100%-var(--code-fit))] group-data-resizing/panel:h-full",
    handle: "-top-1",
    slot: "shrink-0 [--code-fit:min(var(--code-h),var(--code-max))] [--code-max:calc(100dvh-(--spacing(56)))] md:h-(--code-fit) max-h-(--code-max)",
  },
  info: {
    body: "inset-y-0 left-0 w-(--info-size) translate-x-[calc(var(--info-w)-100%)] group-data-resizing/panel:w-full",
    handle: "-right-1",
    slot: "z-10 w-(--info-w)",
  },
  props: {
    body: "inset-y-0 right-0 w-(--props-size) translate-x-[calc(100%-var(--props-w))] group-data-resizing/panel:w-full",
    handle: "-left-1",
    slot: "z-10 w-(--props-w)",
  },
} satisfies Record<PanelId, { body: string; handle: string; slot: string }>;

interface DockedPanelProps {
  /** The workspace element that `usePanelLayout` lays out. */
  root: RefObject<HTMLElement | null>;
  panel: PanelId;
  state: PanelState;
  /** Names the panel's landmark. */
  label: string;
  onDraggingChange: (dragging: boolean) => void;
  children: ReactNode;
}

/**
 * A panel docked to an edge of the workspace, desktop only. Its slot takes the open or closed size
 * at once and the body slides over it with `translate`, so what sits beside it is laid out once
 * and the slide never waits on the main thread. A drag sizes the slot directly, and the size
 * reaches the layout store when it ends.
 */
export const DockedPanel = ({
  root,
  panel,
  state: { open, size },
  label,
  onDraggingChange,
  children,
}: DockedPanelProps) => {
  const slot = useRef<HTMLElement>(null);
  const dragged = useRef<number | null>(null);
  const [resizing, setResizing] = useState(false);
  const styles = PANEL_CLASS[panel];
  const { dimension } = PANEL_BOUNDS[panel];

  const settle = (action: PanelAction) => {
    if (root.current && slot.current && dragged.current !== null) {
      releasePanel(panel, { root: root.current, size: dragged.current, slot: slot.current });
      dragged.current = null;
    }

    dispatchPanel(action);
  };

  return (
    <aside
      ref={slot}
      aria-label={label}
      data-resizing={resizing || undefined}
      className={cn("group/panel relative hidden md:block", styles.slot)}
    >
      <div
        className={cn(
          "bg-background absolute group-data-resizing/panel:translate-none",
          PANEL_SLIDE,
          styles.body,
        )}
      >
        <div inert={!open} className="h-full overflow-hidden">
          {children}
        </div>
        {open && (
          <PanelHandle
            panel={panel}
            size={size}
            dispatch={settle}
            onDrag={(next) => {
              dragged.current = next;
              slot.current?.style.setProperty(dimension, `${next}px`);
            }}
            onDraggingChange={(dragging) => {
              setResizing(dragging);
              onDraggingChange(dragging);
            }}
            className={styles.handle}
          />
        )}
      </div>
    </aside>
  );
};
