"use client";

import { Tooltip, TooltipContent, TooltipTrigger } from "./tooltip";

export const controls = {
  type: {
    default: "block",
    group: "Motion",
    label: "Animation",
    options: [
      { label: "Pixel grid", value: "block" },
      { label: "Fade", value: "default" },
    ],
    type: "select",
  },
  cols: {
    default: 11,
    group: "Motion",
    label: "Columns",
    max: 24,
    min: 2,
    step: 1,
    type: "stepper",
  },
  rows: { default: 8, group: "Motion", max: 16, min: 2, step: 1, type: "stepper" },
  fade: {
    type: "easing",
    label: "Fade",
    group: "Motion",
    default: { duration: 0.07, ease: [0, 0, 0.58, 1] },
  },
  placement: {
    default: "top",
    group: "Tooltip",
    options: ["top", "right", "bottom", "left"],
    type: "anchor",
  },
  width: { default: 200, group: "Tooltip", max: 400, min: 80, step: 10, type: "number" },
  aspectRatio: {
    default: "16/9",
    group: "Tooltip",
    options: [
      { label: "16:9", value: "16/9" },
      { label: "4:3", value: "4/3" },
      { label: "1:1", value: "1/1" },
      { label: "3:4", value: "3/4" },
    ],
    type: "select",
  },
  label: {
    default: "Hover",
    group: "Tooltip",
    label: "Trigger label",
    placeholder: "Hover",
    type: "text",
  },
  panelColor: { default: "#020617", group: "Color", label: "Panel", type: "color" },
  guides: { default: true, group: "Color", label: "Guide lines", type: "boolean" },
  guideColor: { default: "#334155", group: "Color", label: "Guide color", type: "color" },
  background: { default: "#1d293d", group: "Color", label: "Backdrop", type: "color" },
} as const;

interface PreviewProps {
  aspectRatio: string;
  background: string;
  cols: number;
  guideColor: string;
  guides: boolean;
  label: string;
  panelColor: string;
  placement: "top" | "right" | "bottom" | "left";
  rows: number;
  fade:
    | { visualDuration: number; bounce: number }
    | { stiffness: number; damping: number; mass: number }
    | { duration: number; ease: readonly [number, number, number, number] };
  type: "block" | "default";
  width: number;
}

const Preview = ({
  aspectRatio = controls.aspectRatio.default,
  background = controls.background.default,
  cols = controls.cols.default,
  guideColor = controls.guideColor.default,
  guides = controls.guides.default,
  label = controls.label.default,
  panelColor = controls.panelColor.default,
  placement = controls.placement.default,
  rows = controls.rows.default,
  fade = controls.fade.default,
  type = controls.type.default,
  width = controls.width.default,
}: Partial<PreviewProps>) => (
  <div
    className="flex h-screen items-center justify-center text-slate-50"
    style={{ backgroundColor: background }}
  >
    <Tooltip placement={placement}>
      <TooltipTrigger className="p-4">{label}</TooltipTrigger>
      <TooltipContent
        type={type}
        cols={cols}
        rows={rows}
        blockDuration={"duration" in fade ? fade.duration : controls.fade.default.duration}
        blockTransition={
          "ease" in fade
            ? { duration: fade.duration, ease: [...fade.ease] }
            : { ...fade, type: "spring" }
        }
        panelColor={panelColor}
        guides={guides}
        guideColor={guideColor}
      >
        <div style={{ aspectRatio, width }} />
      </TooltipContent>
    </Tooltip>
  </div>
);

export default Preview;
