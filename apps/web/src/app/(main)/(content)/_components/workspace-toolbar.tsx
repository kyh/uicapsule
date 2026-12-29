"use client";

import { memo } from "react";
import type { ReactNode } from "react";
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
import { SegmentedControl } from "@repo/ui/components/segmented-control";

import type { ContentComponentSummary, DefaultSize } from "#/lib/content/content-schema.ts";
import { dispatchPanel } from "./panel-layout.ts";
import { PREVIEW_WIDTH } from "./preview-stage.tsx";
import { TooltipButton } from "@repo/ui/components/tooltip-button";

const Divider = () => <span aria-hidden className="bg-border mx-1 h-4 w-px max-md:hidden" />;

const WIDTH_PRESETS: { value: DefaultSize; label: string; icon: ReactNode }[] = [
  { icon: <SmartphoneIcon />, label: "Phone width", value: "sm" },
  { icon: <TabletIcon />, label: "Tablet width", value: "md" },
  { icon: <MonitorIcon />, label: "Full width", value: "full" },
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
    <TooltipButton
      label={inspect ? "Stop inspecting" : "Inspect elements"}
      pressed={inspect}
      disabled={!inspectable}
      onClick={onToggleInspect}
    >
      <SquareDashedMousePointerIcon />
    </TooltipButton>
    <TooltipButton
      label={codeOpen ? "Hide code" : "Show code"}
      pressed={codeOpen}
      onClick={toggleCode}
    >
      <SquareTerminalIcon />
    </TooltipButton>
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
  <SegmentedControl
    label="Preview width"
    className="max-md:hidden"
    options={WIDTH_PRESETS}
    value={WIDTH_PRESETS.find(({ value }) => PREVIEW_WIDTH[value] === width)?.value ?? null}
    onChange={(size) => {
      onWidthChange(PREVIEW_WIDTH[size]);
    }}
  />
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
    <TooltipButton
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
    </TooltipButton>
    <TooltipButton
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
    </TooltipButton>
    <TooltipButton
      label={OPEN_IN_NEW_TAB}
      nativeButton={false}
      render={
        <a href={previewHref} target="_blank" rel="noreferrer" aria-label={OPEN_IN_NEW_TAB} />
      }
    >
      <ExternalLinkIcon />
    </TooltipButton>
    <Divider />
    <TooltipButton
      label={propsOpen ? "Hide props" : "Show props"}
      pressed={propsOpen}
      className="max-md:hidden"
      onClick={toggleProps}
    >
      <PanelRightIcon />
    </TooltipButton>
  </>
);

/** The toolbar's trailing actions: paging on a phone, opening the preview, and the props toggle. */
export const StageActions = memo(StageActionsBase);
