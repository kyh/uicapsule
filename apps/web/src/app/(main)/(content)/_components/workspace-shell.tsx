"use client";

import { useState } from "react";
import type { ReactNode } from "react";
import { PanelLeftIcon } from "lucide-react";
import { useMediaQuery } from "@repo/ui/hooks/use-media-query";
import { cn } from "cn";

import { DockedPanel, PANEL_SLIDE } from "./docked-panel.tsx";
import { MobileSheet } from "./mobile-sheet.tsx";
import { dispatchPanel, panelLayoutScript } from "./panel-layout.ts";
import type { usePanelLayout } from "./panel-layout.ts";
import { TooltipButton } from "@repo/ui/components/tooltip-button";

const DESKTOP_QUERY = "(min-width: 768px)";

const GLIDE = {
  center:
    "md:relative md:left-[calc(-1*var(--glide))] md:translate-x-(--glide) md:[--glide:round(calc((var(--info-w)-var(--props-w))/2),1px)]",
  end: "md:relative md:left-(--props-w) md:translate-x-[calc(-1*var(--props-w))]",
  start: "md:relative md:left-[calc(-1*var(--info-w))] md:translate-x-(--info-w)",
} as const;

interface WorkspaceShellProps {
  /** The element id the inline layout script finds before first paint. */
  id: string;
  panels: ReturnType<typeof usePanelLayout>;
  /** What the details panel describes, for its landmark and the phone drawer's title. */
  infoLabel: string;
  infoDescription: string;
  info: ReactNode;
  infoFooter?: ReactNode;
  toolbarCenter?: ReactNode;
  toolbarEnd?: ReactNode;
  /** The stage: the preview or capture between the panels. */
  children: ReactNode;
  /** The docked code panel under the stage, desktop only. */
  code?: ReactNode;
  /** The props panel on the right, desktop only; without it the grid has two columns. */
  props?: ReactNode;
}

/**
 * The docked workspace `/ui/<slug>` renders for a component and for a reference: a resizable
 * details panel, a toolbar over the stage, and optionally a code panel and a props panel. Panel
 * sizes come from `usePanelLayout` and apply before first paint; on a phone the details open in a
 * drawer instead.
 *
 * Opening or closing a side panel lays the stage out at its final place at once, so the preview
 * resizes once. `GLIDE` hides that jump: `left` cancels it and an equal `translate` slides it
 * away, off the main thread. At rest the two always add up to nothing.
 */
export const WorkspaceShell = ({
  id,
  panels: { layout, ref },
  infoLabel,
  infoDescription,
  info,
  infoFooter,
  toolbarCenter,
  toolbarEnd,
  children,
  code,
  props,
}: WorkspaceShellProps) => {
  const isDesktop = useMediaQuery(DESKTOP_QUERY);
  const [dragging, setDragging] = useState(false);
  const [mobileInfoOpen, setMobileInfoOpen] = useState(false);
  const infoOpen = isDesktop ? layout.info.open : mobileInfoOpen;

  return (
    <>
      <div
        ref={ref}
        id={id}
        suppressHydrationWarning
        data-dragging={dragging || undefined}
        className={cn(
          "flex h-[calc(100dvh-(--spacing(16)))] flex-col border-t [--code-h:0px] [--code-size:280px] [--info-size:340px] [--info-w:340px] [--props-size:300px] [--props-w:300px] md:grid md:grid-rows-[minmax(0,1fr)] md:overflow-clip",
          props === undefined
            ? "md:grid-cols-[auto_minmax(0,1fr)]"
            : "md:grid-cols-[auto_minmax(0,1fr)_auto]",
          "data-dragging:select-none data-dragging:transition-none data-dragging:[&_*]:transition-none! data-dragging:[&_iframe]:pointer-events-none",
        )}
      >
        <DockedPanel
          root={ref}
          panel="info"
          label={infoLabel}
          state={layout.info}
          onDraggingChange={setDragging}
        >
          <div className="flex h-full flex-col border-r">
            <div className="min-h-0 flex-1 overflow-y-auto">{info}</div>
            {infoFooter}
          </div>
        </DockedPanel>

        <div className="@container/stage flex min-w-0 flex-col max-md:contents md:min-h-0">
          <div className="flex shrink-0 items-center gap-1 p-4 [scrollbar-width:none] max-md:overflow-x-auto @max-xs/stage:overflow-x-auto md:grid md:grid-cols-[1fr_auto_1fr]">
            <div className={cn("flex shrink-0 items-center gap-1", PANEL_SLIDE, GLIDE.start)}>
              <TooltipButton
                label={infoOpen ? "Hide details" : "Show details"}
                pressed={infoOpen}
                onClick={() => {
                  if (isDesktop) {
                    dispatchPanel({ panel: "info", type: "toggle" });
                  } else {
                    setMobileInfoOpen((open) => !open);
                  }
                }}
              >
                <PanelLeftIcon />
              </TooltipButton>
            </div>
            <div className={cn("contents md:block", PANEL_SLIDE, GLIDE.center)}>
              {toolbarCenter}
            </div>
            <div
              className={cn(
                "ml-auto flex shrink-0 items-center gap-0.5 md:justify-self-end",
                PANEL_SLIDE,
                GLIDE.end,
              )}
            >
              {toolbarEnd}
            </div>
          </div>

          <div className={cn("min-h-0 flex-1", PANEL_SLIDE, GLIDE.center)}>{children}</div>

          {code === undefined ? null : (
            <DockedPanel
              root={ref}
              panel="code"
              label="Code"
              state={layout.code}
              onDraggingChange={setDragging}
            >
              <div className="h-full border-t">{code}</div>
            </DockedPanel>
          )}
        </div>

        {props === undefined ? null : (
          <DockedPanel
            root={ref}
            panel="props"
            label="Props"
            state={layout.props}
            onDraggingChange={setDragging}
          >
            <div className="h-full overflow-y-auto border-l">{props}</div>
          </DockedPanel>
        )}
      </div>
      <MobileSheet
        open={!isDesktop && mobileInfoOpen}
        title={infoLabel}
        description={infoDescription}
        onClose={() => {
          setMobileInfoOpen(false);
        }}
      >
        {info}
      </MobileSheet>
      <div
        hidden
        // oxlint-disable-next-line react/no-danger -- inline script must run during HTML parsing so stored panel sizes apply before first paint
        dangerouslySetInnerHTML={{ __html: `<script>${panelLayoutScript(id)}</script>` }}
      />
    </>
  );
};
