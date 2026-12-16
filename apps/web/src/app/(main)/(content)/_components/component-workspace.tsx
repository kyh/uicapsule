"use client";

import { Suspense, useCallback, useMemo, useReducer, useState } from "react";
import dynamic from "next/dynamic";
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  ExternalLinkIcon,
  MonitorIcon,
  PanelRightIcon,
  SmartphoneIcon,
  SquareDashedMousePointerIcon,
  SquareTerminalIcon,
  TabletIcon,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Tabs, TabsIndicator, TabsList, TabsTrigger } from "@repo/ui/components/tabs";

import { contentElements } from "#/lib/content/content-categories.ts";
import type { ContentComponentSummary, DefaultSize } from "#/lib/content/content-schema.ts";
import { previewFrameSrc } from "#/lib/preview-protocol.ts";
import { InfoPager, InfoPanel } from "./info-panel.tsx";
import { usePanelLayout } from "./panel-layout.ts";
import { PREVIEW_WIDTH, PreviewStage } from "./preview-stage.tsx";
import { PropsPanel } from "./props-panel.tsx";
import { ToolbarButton } from "./toolbar-button.tsx";
import { useLiveProps } from "./use-live-props.ts";
import { useWorkspaceHistory } from "./use-workspace-history.ts";
import { useWorkspaceKeys } from "./use-workspace-keys.ts";
import { WorkspaceShell } from "./workspace-shell.tsx";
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

const frameSlug = (component: ContentComponentSummary | undefined) =>
  component?.type === "local" ? component.slug : null;

const orderComponents = (components: ContentComponentSummary[]) =>
  contentElements.flatMap((element) =>
    components
      .filter((c) => c.tags.includes(element.slug))
      .toSorted((a, b) => a.name.localeCompare(b.name)),
  );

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

const OPEN_IN_NEW_TAB = "Open in new tab";

interface ComponentWorkspaceProps {
  initialSlug: string;
  feed: ContentComponentSummary[];
}

export const ComponentWorkspace = ({ initialSlug, feed }: ComponentWorkspaceProps) => {
  const panels = usePanelLayout();
  const { layout, setPanel, togglePanel } = panels;
  const [codeMounted, setCodeMounted] = useState(layout.code.open);
  const ordered = useMemo(() => orderComponents(feed), [feed]);
  const [workspace, dispatch] = useReducer(reduceWorkspace, initialSlug, initialWorkspace);
  const { inspect, widths } = workspace;

  const activeIndex = Math.max(
    0,
    ordered.findIndex((c) => c.slug === workspace.slug),
  );

  const active = ordered[activeIndex];
  const prev = ordered[activeIndex - 1];
  const next = ordered[activeIndex + 1];
  const { select, slug } = useWorkspaceHistory(initialSlug, active?.name);

  if (layout.code.open && !codeMounted) {
    setCodeMounted(true);
  }

  if (slug !== workspace.slug) {
    dispatch({ slug, type: "select" });
  }

  const {
    onControlsChange,
    props: liveProps,
    reset: resetProps,
    setValue: setPropValue,
  } = useLiveProps(frameSlug(active));

  useWorkspaceKeys((delta) => {
    const destination = ordered[activeIndex + delta];

    if (destination) {
      select(destination.slug);
    }
  });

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

  return (
    <WorkspaceShell
      id={WORKSPACE_ID}
      panels={panels}
      infoLabel="Component details"
      infoDescription={active.name}
      info={<InfoPanel key={active.slug} component={active} />}
      infoFooter={<InfoPager prev={prev} next={next} onSelect={select} />}
      toolbarCenter={
        <Tabs
          value={preset ?? null}
          className="max-md:hidden"
          onValueChange={(size: DefaultSize) => {
            onWidthChange(PREVIEW_WIDTH[size]);
          }}
        >
          <TabsList aria-label="Preview width" className="relative h-7 gap-0.5 bg-transparent p-0">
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
      }
      toolbarEnd={
        <>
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
              <a href={previewHref} target="_blank" rel="noreferrer" aria-label={OPEN_IN_NEW_TAB} />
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
        </>
      }
      code={
        codeMounted && (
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
        )
      }
      props={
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
      }
    >
      <PreviewStage
        component={active}
        inspect={inspect}
        onInspectEnd={endInspect}
        width={width}
        values={liveProps.status === "ready" ? liveProps.values : undefined}
        onWidthChange={onWidthChange}
        onControlsChange={onControlsChange}
      />
    </WorkspaceShell>
  );
};
