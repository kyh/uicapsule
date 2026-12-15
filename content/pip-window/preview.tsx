"use client";

import type { PipCorner } from "./pip-window";
import { PipWindow, PipWindowBackdrop, PipWindowPlayer } from "./pip-window";

export const controls = {
  momentum: {
    default: 0.18,
    group: "Physics",
    label: "Throw",
    max: 0.4,
    min: 0.04,
    step: 0.01,
    type: "number",
  },
  bounce: {
    default: 0.32,
    group: "Physics",
    label: "Bounce",
    max: 0.6,
    min: 0.08,
    step: 0.01,
    type: "number",
  },
  duration: {
    default: 0.55,
    group: "Physics",
    label: "Settle time",
    max: 1.2,
    min: 0.25,
    step: 0.05,
    type: "number",
  },
  tuck: { default: true, group: "Physics", label: "Edge tuck", type: "boolean" },
  peek: {
    default: 26,
    group: "Physics",
    label: "Peek tab",
    max: 56,
    min: 18,
    step: 1,
    type: "number",
  },
  defaultCorner: {
    type: "anchor",
    label: "Start corner",
    group: "Layout",
    default: "bottom right",
    options: ["top left", "top right", "bottom left", "bottom right"],
  },
  width: {
    default: 150,
    group: "Layout",
    label: "Window width",
    max: 200,
    min: 120,
    step: 2,
    type: "number",
  },
  margin: {
    default: 14,
    group: "Layout",
    label: "Edge margin",
    max: 40,
    min: 6,
    step: 1,
    type: "number",
  },
  accent: { default: "#00d492", group: "Surface", label: "Speaking", type: "color" },
  name: { default: "Mochi", group: "Copy", label: "Caller", placeholder: "Name", type: "text" },
  initials: { default: "M", group: "Copy", label: "Initials", placeholder: "M", type: "text" },
  hint: {
    default: "Flick to a corner or tuck against an edge",
    group: "Copy",
    label: "Hint",
    placeholder: "Hint text",
    type: "text",
  },
} as const;

const corners = {
  "top left": "top-left",
  "top right": "top-right",
  "bottom left": "bottom-left",
  "bottom right": "bottom-right",
} satisfies Record<string, PipCorner>;

interface PreviewProps {
  accent: string;
  bounce: number;
  defaultCorner: keyof typeof corners;
  duration: number;
  hint: string;
  initials: string;
  margin: number;
  momentum: number;
  name: string;
  peek: number;
  tuck: boolean;
  width: number;
}

const Preview = ({
  accent = controls.accent.default,
  bounce = controls.bounce.default,
  defaultCorner = controls.defaultCorner.default,
  duration = controls.duration.default,
  hint = controls.hint.default,
  initials = controls.initials.default,
  margin = controls.margin.default,
  momentum = controls.momentum.default,
  name = controls.name.default,
  peek = controls.peek.default,
  tuck = controls.tuck.default,
  width = controls.width.default,
}: Partial<PreviewProps>) => (
  <main
    className="grid h-dvh place-items-center overflow-hidden bg-[#e7e7f4]"
    style={{ gridTemplateColumns: "100%" }}
  >
    <div style={{ zoom: "min(1, tan(atan2(96vw, 560px)), tan(atan2(96dvh, 400px)))" }}>
      <PipWindow
        key={defaultCorner}
        accent={accent}
        bounce={bounce}
        defaultCorner={corners[defaultCorner]}
        duration={duration}
        hint={hint}
        initials={initials}
        margin={margin}
        momentum={momentum}
        name={name}
        peek={peek}
        tuck={tuck}
        width={width}
      >
        <PipWindowBackdrop />
        <PipWindowPlayer />
      </PipWindow>
    </div>
  </main>
);

export default Preview;
