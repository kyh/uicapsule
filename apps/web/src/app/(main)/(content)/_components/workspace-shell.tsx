"use client";

import { useState } from "react";
import type { ReactNode } from "react";
import { PanelLeftIcon } from "lucide-react";
import { useMediaQuery } from "@repo/ui/hooks/use-media-query";
import { cn } from "cn";

import { MobileSheet } from "./mobile-sheet.tsx";
import { PanelHandle } from "./panel-handle.tsx";
import { panelLayoutScript } from "./panel-layout.ts";
import type { usePanelLayout } from "./panel-layout.ts";
import { ToolbarButton } from "./toolbar-button.tsx";

const DESKTOP_QUERY = "(min-width: 768px)";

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
 */
export const WorkspaceShell = ({
  id,
  panels: { layout, ref, setPanel, togglePanel },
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
          "flex h-[calc(100dvh-(--spacing(16)))] flex-col border-t [--code-h:0px] [--code-size:280px] [--info-size:340px] [--info-w:340px] [--props-size:300px] [--props-w:300px] md:grid md:grid-rows-[minmax(0,1fr)] md:overflow-hidden",
          props === undefined
            ? "md:grid-cols-[var(--info-w)_minmax(0,1fr)]"
            : "md:grid-cols-[var(--info-w)_minmax(0,1fr)_var(--props-w)]",
          "ease-out-quint md:transition-[grid-template-columns] md:duration-300 motion-reduce:transition-none",
          "data-dragging:select-none data-dragging:transition-none data-dragging:[&_*]:transition-none! data-dragging:[&_iframe]:pointer-events-none",
        )}
      >
        <aside aria-label={infoLabel} className="relative hidden min-w-0 md:block">
          <div inert={!layout.info.open} className="flex h-full justify-end overflow-hidden">
            <div className="flex h-full w-(--info-size) shrink-0 flex-col border-r">
              <div className="min-h-0 flex-1 overflow-y-auto">{info}</div>
              {infoFooter}
            </div>
          </div>
          <PanelHandle
            panel="info"
            state={layout.info}
            onChange={setPanel}
            onDraggingChange={setDragging}
            className="-right-1"
          />
        </aside>

        <div className="flex min-w-0 flex-col max-md:contents md:min-h-0">
          <div className="flex shrink-0 items-center gap-1 overflow-x-auto p-4 [scrollbar-width:none] md:grid md:grid-cols-[1fr_auto_1fr]">
            <div className="flex shrink-0 items-center gap-1">
              <ToolbarButton
                label={infoOpen ? "Hide details" : "Show details"}
                pressed={infoOpen}
                onClick={() => {
                  if (isDesktop) {
                    togglePanel("info");
                  } else {
                    setMobileInfoOpen((open) => !open);
                  }
                }}
              >
                <PanelLeftIcon />
              </ToolbarButton>
            </div>
            {toolbarCenter ?? <span />}
            <div className="ml-auto flex shrink-0 items-center gap-0.5 md:justify-self-end">
              {toolbarEnd}
            </div>
          </div>

          <div className="min-h-0 flex-1">{children}</div>

          {code === undefined ? null : (
            <div className="relative shrink-0 [--code-fit:min(var(--code-h),calc(100dvh-(--spacing(56))))] max-md:hidden md:h-(--code-fit)">
              <div className="bg-background ease-out-quint absolute inset-x-0 bottom-0 h-(--code-size) max-h-[calc(100dvh-(--spacing(56)))] translate-y-[calc(100%-var(--code-fit))] transition-[translate] duration-300 motion-reduce:transition-none">
                <PanelHandle
                  panel="code"
                  state={layout.code}
                  onChange={setPanel}
                  onDraggingChange={setDragging}
                  className="-top-1"
                />
                {code}
              </div>
            </div>
          )}
        </div>

        {props === undefined ? null : (
          <aside aria-label="Props" className="relative hidden min-w-0 md:block">
            <div inert={!layout.props.open} className="h-full overflow-hidden">
              <div className="h-full w-(--props-size) overflow-y-auto border-l">{props}</div>
            </div>
            <PanelHandle
              panel="props"
              state={layout.props}
              onChange={setPanel}
              onDraggingChange={setDragging}
              className="-left-1"
            />
          </aside>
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
