"use client";

import { CircleToSearch, CircleToSearchCatalog, CircleToSearchControls } from "./circle-to-search";

export const controls = {
  strokeStart: { default: "#a5b4fc", group: "Stroke", label: "Stroke start", type: "color" },
  strokeMid: { default: "#f0abfc", group: "Stroke", label: "Stroke middle", type: "color" },
  strokeEnd: { default: "#67e8f9", group: "Stroke", label: "Stroke end", type: "color" },
  strokeWidth: {
    default: 5,
    group: "Stroke",
    label: "Stroke width",
    max: 12,
    min: 2,
    step: 0.5,
    type: "number",
  },
  strokeGlow: {
    default: 10,
    group: "Stroke",
    label: "Stroke glow",
    max: 24,
    min: 0,
    step: 1,
    type: "number",
  },
  accent: { default: "#7c86ff", group: "Surface", label: "Accent", type: "color" },
  dim: {
    default: 0.35,
    group: "Surface",
    label: "Dim",
    max: 0.7,
    min: 0,
    step: 0.05,
    type: "number",
  },
  pulseDuration: {
    default: 2,
    group: "Motion",
    label: "Edge pulse",
    max: 5,
    min: 0.6,
    step: 0.1,
    type: "number",
  },
  sheetBounce: {
    default: 0.18,
    group: "Motion",
    label: "Sheet bounce",
    max: 0.6,
    min: 0,
    step: 0.02,
    type: "number",
  },
  title: {
    default: "Frutta",
    group: "Copy",
    label: "Title",
    placeholder: "Page title",
    type: "text",
  },
  subtitle: {
    default: "Mercato di Bologna",
    group: "Copy",
    label: "Subtitle",
    placeholder: "Page subtitle",
    type: "text",
  },
  hint: {
    default: "Circle a fruit",
    group: "Copy",
    label: "Hint",
    placeholder: "Search prompt",
    type: "text",
  },
} as const;

interface PreviewProps {
  accent: string;
  dim: number;
  hint: string;
  pulseDuration: number;
  sheetBounce: number;
  strokeEnd: string;
  strokeGlow: number;
  strokeMid: string;
  strokeStart: string;
  strokeWidth: number;
  subtitle: string;
  title: string;
}

const Preview = ({
  accent = controls.accent.default,
  dim = controls.dim.default,
  hint = controls.hint.default,
  pulseDuration = controls.pulseDuration.default,
  sheetBounce = controls.sheetBounce.default,
  strokeEnd = controls.strokeEnd.default,
  strokeGlow = controls.strokeGlow.default,
  strokeMid = controls.strokeMid.default,
  strokeStart = controls.strokeStart.default,
  strokeWidth = controls.strokeWidth.default,
  subtitle = controls.subtitle.default,
  title = controls.title.default,
}: Partial<PreviewProps>) => (
  <main
    className="grid h-dvh place-items-center overflow-hidden bg-[#172539]"
    style={{ gridTemplateColumns: "100%" }}
  >
    <div style={{ zoom: "min(1, tan(atan2(96vw, 450px)), tan(atan2(96dvh, 550px)))" }}>
      <CircleToSearch
        accent={accent}
        dim={dim}
        hint={hint}
        pulseDuration={pulseDuration}
        sheetBounce={sheetBounce}
        strokeColors={[strokeStart, strokeMid, strokeEnd]}
        strokeGlow={strokeGlow}
        strokeWidth={strokeWidth}
        subtitle={subtitle}
        title={title}
      >
        <CircleToSearchCatalog />
        <CircleToSearchControls />
      </CircleToSearch>
    </div>
  </main>
);

export default Preview;
