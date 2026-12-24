"use client";

import { Suspense, useCallback, useMemo, useReducer, useState } from "react";
import dynamic from "next/dynamic";

import { contentElements } from "#/lib/content/content-categories.ts";
import type { ContentComponentSummary } from "#/lib/content/content-schema.ts";
import { previewFrameSrc } from "#/lib/preview-protocol.ts";
import { InfoPager, InfoPanel } from "./info-panel.tsx";
import { dispatchPanel, usePanelLayout } from "./panel-layout.ts";
import { PREVIEW_WIDTH, PreviewStage } from "./preview-stage.tsx";
import { PropsPanel } from "./props-panel.tsx";
import { useLiveProps } from "./use-live-props.ts";
import { useWorkspaceHistory } from "./use-workspace-history.ts";
import { useWorkspaceKeys } from "./use-workspace-keys.ts";
import { WorkspaceShell } from "./workspace-shell.tsx";
import { PanelActions, StageActions, WidthPresets } from "./workspace-toolbar.tsx";
import { initialWorkspace, reduceWorkspace } from "./workspace-state.ts";

const CodeDock = dynamic(async () => {
  const mod = await import("./code-dock.tsx");

  return mod.CodeDock;
});

const WORKSPACE_ID = "component-workspace";

const frameSlug = (component: ContentComponentSummary | undefined) =>
  component?.type === "local" ? component.slug : null;

const orderComponents = (components: ContentComponentSummary[]) =>
  contentElements.flatMap((element) =>
    components
      .filter((c) => c.tags.includes(element.slug))
      .toSorted((a, b) => a.name.localeCompare(b.name)),
  );

const closeCode = () => {
  dispatchPanel({ panel: "code", type: "close" });
};

interface ComponentWorkspaceProps {
  initialSlug: string;
  feed: ContentComponentSummary[];
}

export const ComponentWorkspace = ({ initialSlug, feed }: ComponentWorkspaceProps) => {
  const panels = usePanelLayout();
  const { layout } = panels;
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

  const toggleInspect = useCallback(() => {
    dispatch({ type: "toggle-inspect" });
  }, []);

  const onWidthChange = useCallback((width: number) => {
    dispatch({ type: "resize", width });
  }, []);

  if (!active) {
    return null;
  }

  const width = widths[active.slug] ?? PREVIEW_WIDTH[active.defaultSize ?? "full"];
  const previewHref = active.type === "remote" ? active.iframeUrl : previewFrameSrc(active.slug);

  return (
    <WorkspaceShell
      id={WORKSPACE_ID}
      panels={panels}
      infoLabel="Component details"
      infoDescription={active.name}
      info={<InfoPanel key={active.slug} component={active} />}
      infoFooter={<InfoPager prev={prev} next={next} onSelect={select} />}
      toolbarCenter={<WidthPresets width={width} onWidthChange={onWidthChange} />}
      toolbarEnd={
        <StageActions
          prev={prev}
          next={next}
          previewHref={previewHref}
          propsOpen={layout.props.open}
          onSelect={select}
        />
      }
      code={
        codeMounted && (
          <Suspense>
            <CodeDock component={active} onClose={closeCode} />
          </Suspense>
        )
      }
      props={
        <PropsPanel
          live={liveProps}
          onChange={setPropValue}
          onReset={resetProps}
          action={
            <PanelActions
              codeOpen={layout.code.open}
              inspect={inspect}
              inspectable={active.type === "local"}
              onToggleInspect={toggleInspect}
            />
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
