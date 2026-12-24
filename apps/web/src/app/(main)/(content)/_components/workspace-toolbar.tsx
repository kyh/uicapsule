"use client";

import { memo } from "react";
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

import type { ContentComponentSummary, DefaultSize } from "#/lib/content/content-schema.ts";
import { dispatchPanel } from "./panel-layout.ts";
import { PREVIEW_WIDTH } from "./preview-stage.tsx";
import { ToolbarButton } from "./toolbar-button.tsx";

const Divider = () => <span aria-hidden className="bg-border mx-1 h-4 w-px max-md:hidden" />;

const WIDTH_PRESETS: { size: DefaultSize; label: string; Icon: LucideIcon }[] = [
  { Icon: SmartphoneIcon, label: "Phone width", size: "sm" },
  { Icon: TabletIcon, label: "Tablet width", size: "md" },
  { Icon: MonitorIcon, label: "Full width", size: "full" },
];

const toggleCode = () => {
  dispatchPanel({ panel: "code", type: "toggle" });
};

interface PanelActionsProps {
  codeOpen: boolean;
  inspect: boolean;
  inspectable: boolean;
  onToggleInspect: () => void;
}

const PanelActionsBase = ({
  codeOpen,
  inspect,
  inspectable,
  onToggleInspect,
}: PanelActionsProps) => (
  <>
    <ToolbarButton
      label={inspect ? "Stop inspecting" : "Inspect elements"}
      pressed={inspect}
      disabled={!inspectable}
      onClick={onToggleInspect}
    >
      <SquareDashedMousePointerIcon />
    </ToolbarButton>
    <ToolbarButton
      label={codeOpen ? "Hide code" : "Show code"}
      pressed={codeOpen}
      onClick={toggleCode}
    >
      <SquareTerminalIcon />
    </ToolbarButton>
  </>
);

/** The inspect and code toggles above the props panel. */
export const PanelActions = memo(PanelActionsBase);

const toggleProps = () => {
  dispatchPanel({ panel: "props", type: "toggle" });
};

interface WidthPresetsProps {
  width: number;
  onWidthChange: (width: number) => void;
}

const WidthPresetsBase = ({ width, onWidthChange }: WidthPresetsProps) => (
  <Tabs
    value={WIDTH_PRESETS.find(({ size }) => PREVIEW_WIDTH[size] === width)?.size ?? null}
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
);

/** Phone, tablet and full width for the preview; none is active at a dragged width. */
export const WidthPresets = memo(WidthPresetsBase);

const OPEN_IN_NEW_TAB = "Open in new tab";

interface StageActionsProps {
  prev: ContentComponentSummary | undefined;
  next: ContentComponentSummary | undefined;
  previewHref: string;
  propsOpen: boolean;
  onSelect: (slug: string) => void;
}

const StageActionsBase = ({ prev, next, previewHref, propsOpen, onSelect }: StageActionsProps) => (
  <>
    <ToolbarButton
      label={prev ? `Previous: ${prev.name}` : "Previous"}
      disabled={!prev}
      className="md:hidden"
      onClick={() => {
        if (prev) {
          onSelect(prev.slug);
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
          onSelect(next.slug);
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
      label={propsOpen ? "Hide props" : "Show props"}
      pressed={propsOpen}
      className="max-md:hidden"
      onClick={toggleProps}
    >
      <PanelRightIcon />
    </ToolbarButton>
  </>
);

/** The toolbar's trailing actions: paging on a phone, opening the preview, and the props toggle. */
export const StageActions = memo(StageActionsBase);
