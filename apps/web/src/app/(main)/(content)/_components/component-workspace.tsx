"use client";

import { Suspense, useCallback, useEffect, useMemo, useReducer, useState } from "react";
import dynamic from "next/dynamic";
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  ExternalLinkIcon,
  MonitorIcon,
  PanelLeftIcon,
  PanelRightIcon,
  SmartphoneIcon,
  SquareDashedMousePointerIcon,
  SquareTerminalIcon,
  TabletIcon,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Tabs, TabsIndicator, TabsList, TabsTrigger } from "@repo/ui/components/tabs";
import { useMediaQuery } from "@repo/ui/hooks/use-media-query";
import { cn } from "cn";

import { contentElements } from "#/lib/content/content-categories.ts";
import type { ContentComponentSummary, DefaultSize } from "#/lib/content/content-schema.ts";
import { previewFrameSrc } from "#/lib/preview-protocol.ts";
import { siteConfig } from "#/lib/site-config.ts";
import { InfoPager, InfoPanel } from "./info-panel.tsx";
import { MobileSheet } from "./mobile-sheet.tsx";
import { PanelHandle } from "./panel-handle.tsx";
import { panelLayoutScript, usePanelLayout } from "./panel-layout.ts";
import { PREVIEW_WIDTH, PreviewStage } from "./preview-stage.tsx";
import { PropsPanel } from "./props-panel.tsx";
import { ToolbarButton } from "./toolbar-button.tsx";
import { useLiveProps } from "./use-live-props.ts";
import { initialWorkspace, reduceWorkspace } from "./workspace-state.ts";

const CodeDock = dynamic(async () => {
  const mod = await import("./code-dock.tsx");

  return mod.CodeDock;
});

const WORKSPACE_ID = "component-workspace";

const WIDTH_PRESETS: { size: DefaultSize; label: string; Icon: LucideIcon }[] = [
  { Icon: SmartphoneIcon, label: "Phone width", size: "sm" },
  { Icon: TabletIcon, label: "Tablet width", size: "md" },
  { Icon: MonitorIcon, label: "Full width", size: "full" },
];

const KEY_DELTA = new Map<string, 1 | -1>([
  ["j", 1],
  ["k", -1],
]);

const KEYBOARD_WIDGETS =
  'input, textarea, select, [role="combobox"], [role="listbox"], [role="menu"], [role="radio"], [role="radiogroup"], [role="slider"], [role="spinbutton"], [role="switch"], [role="textbox"]';

const handlesOwnKeys = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || target.closest(KEYBOARD_WIDGETS) !== null);

const frameSlug = (component: ContentComponentSummary | undefined) =>
  component?.type === "local" ? component.slug : null;

const orderComponents = (components: ContentComponentSummary[]) =>
  contentElements.flatMap((element) =>
    components
      .filter((c) => c.tags.includes(element.slug))
      .toSorted((a, b) => a.name.localeCompare(b.name)),
  );

const slugFromPath = (pathname: string) =>
  /^\/ui\/(?<slug>[^/]+)\/?$/u.exec(pathname)?.groups?.slug;

const Divider = () => <span aria-hidden className="bg-border mx-1 h-4 w-px max-md:hidden" />;

interface CodeToggleProps {
  open: boolean;
  onToggle: () => void;
}

const CodeToggle = ({ open, onToggle }: CodeToggleProps) => (
  <ToolbarButton label={open ? "Hide code" : "Show code"} pressed={open} onClick={onToggle}>
    <SquareTerminalIcon />
  </ToolbarButton>
);

interface InspectToggleProps {
  on: boolean;
  disabled: boolean;
  onToggle: () => void;
}

const InspectToggle = ({ on, disabled, onToggle }: InspectToggleProps) => (
  <ToolbarButton
    label={on ? "Stop inspecting" : "Inspect elements"}
    pressed={on}
    disabled={disabled}
    onClick={onToggle}
  >
    <SquareDashedMousePointerIcon />
  </ToolbarButton>
);

const DESKTOP_QUERY = "(min-width: 768px)";

const OPEN_IN_NEW_TAB = "Open in new tab";

const PANEL_EASE = "ease-[cubic-bezier(0.23,1,0.32,1)]";

interface ComponentWorkspaceProps {
  initialSlug: string;
  feed: ContentComponentSummary[];
}

export const ComponentWorkspace = ({ initialSlug, feed }: ComponentWorkspaceProps) => {
  const { layout, ref, setPanel, togglePanel } = usePanelLayout();
  const [codeMounted, setCodeMounted] = useState(layout.code.open);
  const isDesktop = useMediaQuery(DESKTOP_QUERY);
  const [dragging, setDragging] = useState(false);
  const [workspace, dispatch] = useReducer(reduceWorkspace, initialSlug, initialWorkspace);
  const [prevInitialSlug, setPrevInitialSlug] = useState(initialSlug);
  const [mobileInfoOpen, setMobileInfoOpen] = useState(false);
  const { inspect, widths } = workspace;

  if (layout.code.open && !codeMounted) {
    setCodeMounted(true);
  }

  if (prevInitialSlug !== initialSlug) {
    setPrevInitialSlug(initialSlug);
    dispatch({ slug: initialSlug, type: "select" });
  }

  const ordered = useMemo(() => orderComponents(feed), [feed]);

  const activeIndex = Math.max(
    0,
    ordered.findIndex((c) => c.slug === workspace.slug),
  );

  const active = ordered[activeIndex];
  const prev = ordered[activeIndex - 1];
  const next = ordered[activeIndex + 1];

  const {
    onControlsChange,
    props: liveProps,
    reset: resetProps,
    setValue: setPropValue,
  } = useLiveProps(frameSlug(active));

  const select = useCallback((slug: string) => {
    dispatch({ slug, type: "select" });

    const path = `/ui/${slug}`;

    if (window.location.pathname !== path) {
      window.history.pushState(null, "", path);
    }
  }, []);

  useEffect(() => {
    if (active) {
      document.title = `${active.name} | ${siteConfig.name}`;
    }
  }, [active]);

  useEffect(() => {
    const onPopState = () => {
      const slug = slugFromPath(window.location.pathname);

      if (slug !== undefined && slug !== "") {
        dispatch({ slug, type: "select" });
      }
    };

    window.addEventListener("popstate", onPopState);

    return () => {
      window.removeEventListener("popstate", onPopState);
    };
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey || handlesOwnKeys(event.target)) {
        return;
      }

      const delta = KEY_DELTA.get(event.key);
      const destination = delta === undefined ? undefined : ordered[activeIndex + delta];

      if (!destination || document.querySelector('[role="dialog"], [role="alertdialog"]')) {
        return;
      }

      event.preventDefault();
      select(destination.slug);
    };

    window.addEventListener("keydown", onKey);

    return () => {
      window.removeEventListener("keydown", onKey);
    };
  }, [activeIndex, ordered, select]);

  const endInspect = useCallback(() => {
    dispatch({ type: "end-inspect" });
  }, []);

  const onWidthChange = useCallback((width: number) => {
    dispatch({ type: "resize", width });
  }, []);

  if (!active) {
    return null;
  }

  const width = widths[active.slug] ?? PREVIEW_WIDTH[active.defaultSize ?? "full"];
  const preset = WIDTH_PRESETS.find((p) => PREVIEW_WIDTH[p.size] === width)?.size;
  const previewHref = active.type === "remote" ? active.iframeUrl : previewFrameSrc(active.slug);
  const infoOpen = isDesktop ? layout.info.open : mobileInfoOpen;

  const toggleInfo = () => {
    if (isDesktop) {
      togglePanel("info");
    } else {
      setMobileInfoOpen((open) => !open);
    }
  };

  return (
    <>
      <div
        ref={ref}
        id={WORKSPACE_ID}
        suppressHydrationWarning
        data-dragging={dragging || undefined}
        className={cn(
          "flex h-[calc(100dvh-(--spacing(16)))] flex-col border-t [--code-h:0px] [--code-size:280px] [--info-size:340px] [--info-w:340px] [--props-size:280px] [--props-w:280px] md:grid md:grid-cols-[var(--info-w)_minmax(0,1fr)_var(--props-w)] md:grid-rows-[minmax(0,1fr)] md:overflow-hidden",
          "md:transition-[grid-template-columns] md:duration-300 motion-reduce:transition-none",
          PANEL_EASE,
          "data-dragging:select-none data-dragging:transition-none data-dragging:[&_*]:transition-none! data-dragging:[&_iframe]:pointer-events-none",
        )}
      >
        <aside aria-label="Component details" className="relative hidden min-w-0 md:block">
          <div inert={!layout.info.open} className="flex h-full justify-end overflow-hidden">
            <div className="flex h-full w-(--info-size) shrink-0 flex-col border-r">
              <div className="min-h-0 flex-1 overflow-y-auto">
                <InfoPanel key={active.slug} component={active} />
              </div>
              <InfoPager prev={prev} next={next} onSelect={select} />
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
                onClick={toggleInfo}
              >
                <PanelLeftIcon />
              </ToolbarButton>
            </div>
            <Tabs
              value={preset ?? null}
              className="max-md:hidden"
              onValueChange={(size: DefaultSize) => {
                onWidthChange(PREVIEW_WIDTH[size]);
              }}
            >
              <TabsList
                aria-label="Preview width"
                className="relative h-7 gap-0.5 bg-transparent p-0"
              >
                <TabsIndicator className="bg-accent rounded-md shadow-none" />
                {WIDTH_PRESETS.map(({ size, label, Icon }) => (
                  <TabsTrigger
                    key={size}
                    value={size}
                    aria-label={label}
                    className="text-muted-foreground hover:text-foreground data-active:text-foreground relative size-7 flex-none rounded-md border-0 p-0"
                  >
                    <Icon className="size-4" />
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
            <div className="ml-auto flex shrink-0 items-center gap-0.5 md:justify-self-end">
              <ToolbarButton
                label={prev ? `Previous: ${prev.name}` : "Previous"}
                disabled={!prev}
                className="md:hidden"
                onClick={() => {
                  if (prev) {
                    select(prev.slug);
                  }
                }}
              >
                <ArrowLeftIcon />
              </ToolbarButton>
              <ToolbarButton
                label={next ? `Next: ${next.name}` : "Next"}
                disabled={!next}
                className="md:hidden"
                onClick={() => {
                  if (next) {
                    select(next.slug);
                  }
                }}
              >
                <ArrowRightIcon />
              </ToolbarButton>
              <ToolbarButton
                label={OPEN_IN_NEW_TAB}
                nativeButton={false}
                render={
                  <a
                    href={previewHref}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={OPEN_IN_NEW_TAB}
                  />
                }
              >
                <ExternalLinkIcon />
              </ToolbarButton>
              <Divider />
              <ToolbarButton
                label={layout.props.open ? "Hide props" : "Show props"}
                pressed={layout.props.open}
                className="max-md:hidden"
                onClick={() => {
                  togglePanel("props");
                }}
              >
                <PanelRightIcon />
              </ToolbarButton>
            </div>
          </div>

          <div className="min-h-0 flex-1">
            <PreviewStage
              component={active}
              inspect={inspect}
              onInspectEnd={endInspect}
              width={width}
              values={liveProps.status === "ready" ? liveProps.values : undefined}
              onWidthChange={onWidthChange}
              onControlsChange={onControlsChange}
            />
          </div>

          <div
            className={cn(
              "relative shrink-0 max-md:hidden md:h-(--code-h) md:max-h-[calc(100dvh-(--spacing(56)))] md:transition-[height] md:duration-300 motion-reduce:transition-none",
              PANEL_EASE,
            )}
          >
            <PanelHandle
              panel="code"
              state={layout.code}
              onChange={setPanel}
              onDraggingChange={setDragging}
              className="-top-1"
            />
            {codeMounted && (
              <div inert={!layout.code.open} className="h-full overflow-hidden">
                <div className="h-(--code-size) max-h-[calc(100dvh-(--spacing(56)))] border-t">
                  <Suspense>
                    <CodeDock
                      component={active}
                      onClose={() => {
                        setPanel("code", { open: false });
                      }}
                    />
                  </Suspense>
                </div>
              </div>
            )}
          </div>
        </div>

        <aside aria-label="Props" className="relative hidden min-w-0 md:block">
          <div inert={!layout.props.open} className="h-full overflow-hidden">
            <div className="h-full w-(--props-size) overflow-y-auto border-l">
              <PropsPanel
                live={liveProps}
                onChange={setPropValue}
                onReset={resetProps}
                action={
                  <>
                    <InspectToggle
                      on={inspect}
                      disabled={active.type === "remote"}
                      onToggle={() => {
                        dispatch({ type: "toggle-inspect" });
                      }}
                    />
                    <CodeToggle
                      open={layout.code.open}
                      onToggle={() => {
                        togglePanel("code");
                      }}
                    />
                  </>
                }
              />
            </div>
          </div>
          <PanelHandle
            panel="props"
            state={layout.props}
            onChange={setPanel}
            onDraggingChange={setDragging}
            className="-left-1"
          />
        </aside>
      </div>
      <MobileSheet
        open={!isDesktop && mobileInfoOpen}
        active={active}
        onClose={() => {
          setMobileInfoOpen(false);
        }}
      />
      <div
        hidden
        // oxlint-disable-next-line react/no-danger -- inline script must run during HTML parsing so stored panel sizes apply before first paint
        dangerouslySetInnerHTML={{ __html: `<script>${panelLayoutScript(WORKSPACE_ID)}</script>` }}
      />
    </>
  );
};
