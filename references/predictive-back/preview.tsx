"use client";

import { PredictiveBack, PredictiveBackHome, PredictiveBackDetail } from "./predictive-back";

export const controls = {
  commitAt: {
    default: 110,
    group: "Gesture",
    label: "Commit Point",
    max: 300,
    min: 40,
    step: 5,
    type: "number",
  },
  edgeWidth: {
    default: 28,
    group: "Gesture",
    label: "Edge Zone",
    max: 96,
    min: 12,
    step: 2,
    type: "number",
  },
  peekScale: {
    default: 0.86,
    group: "Gesture",
    label: "Peek Scale",
    max: 0.98,
    min: 0.7,
    step: 0.01,
    type: "number",
  },
  settleDuration: {
    default: 0.36,
    group: "Motion",
    label: "Settle Duration",
    max: 1.2,
    min: 0.15,
    step: 0.01,
    type: "number",
  },
  bounce: {
    default: 0.15,
    group: "Motion",
    label: "Cancel Bounce",
    max: 0.6,
    min: 0,
    step: 0.01,
    type: "number",
  },
  dim: {
    default: 0.6,
    group: "Surface",
    label: "Behind Dim",
    max: 0.9,
    min: 0,
    step: 0.05,
    type: "number",
  },
  arrow: { default: true, group: "Surface", label: "Back Arrow", type: "boolean" },
  accent: { default: "#fd6331", group: "Surface", label: "Accent", type: "color" },
  title: {
    default: "Stereo Club",
    group: "Copy",
    label: "Album title",
    placeholder: "Album title",
    type: "text",
  },
  hint: {
    default: "Drag from the left edge",
    group: "Copy",
    label: "Hint",
    placeholder: "Helper text",
    type: "text",
  },
} as const;

interface PreviewProps {
  accent: string;
  arrow: boolean;
  bounce: number;
  commitAt: number;
  dim: number;
  edgeWidth: number;
  hint: string;
  peekScale: number;
  settleDuration: number;
  title: string;
}

const Preview = ({
  accent = controls.accent.default,
  arrow = controls.arrow.default,
  bounce = controls.bounce.default,
  commitAt = controls.commitAt.default,
  dim = controls.dim.default,
  edgeWidth = controls.edgeWidth.default,
  hint = controls.hint.default,
  peekScale = controls.peekScale.default,
  settleDuration = controls.settleDuration.default,
  title = controls.title.default,
}: Partial<PreviewProps>) => (
  <main
    className="grid h-dvh place-items-center overflow-hidden bg-[#c6c4bd]"
    style={{ gridTemplateColumns: "100%" }}
  >
    <div style={{ zoom: "min(1, tan(atan2(96vw, 380px)), tan(atan2(96dvh, 520px)))" }}>
      <PredictiveBack
        accent={accent}
        arrow={arrow}
        bounce={bounce}
        commitAt={commitAt}
        dim={dim}
        edgeWidth={edgeWidth}
        hint={hint}
        peekScale={peekScale}
        settleDuration={settleDuration}
        title={title}
      >
        <PredictiveBackHome />
        <PredictiveBackDetail />
      </PredictiveBack>
    </div>
  </main>
);

export default Preview;
