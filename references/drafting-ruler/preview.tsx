"use client";

import { DraftingRuler } from "./drafting-ruler";

export const controls = {
  centimetres: {
    default: 19,
    group: "Ruler",
    label: "Length (cm)",
    max: 24,
    min: 8,
    step: 1,
    type: "number",
  },
  scale: {
    default: 46,
    group: "Ruler",
    label: "Pixels per cm",
    max: 56,
    min: 34,
    step: 1,
    type: "number",
  },
  frost: {
    default: 0.45,
    group: "Ruler",
    label: "Frost",
    max: 1,
    min: 0,
    step: 0.05,
    type: "number",
  },
  tint: { default: "#e3e5e8", group: "Ruler", label: "Acrylic", type: "color" },
  engraving: {
    default: "Professional Drafting",
    group: "Ruler",
    label: "Engraving",
    placeholder: "Maker's mark",
    type: "text",
  },
  light: { default: 118, group: "Paper", label: "Light from", type: "angle" },
  caustics: {
    default: 0.9,
    group: "Paper",
    label: "Focused light",
    max: 1,
    min: 0,
    step: 0.05,
    type: "number",
  },
  paper: { default: "#f5f5f4", group: "Paper", label: "Paper", type: "color" },
  grid: { default: true, group: "Paper", label: "Grid", type: "boolean" },
  snap: {
    default: "fine",
    group: "Pencil",
    label: "Snap to",
    options: [
      { label: "Every tick", value: "fine" },
      { label: "5 mm and 1/4 in", value: "coarse" },
      { label: "Off", value: "off" },
    ],
    type: "select",
  },
  lead: { default: "#334155", group: "Pencil", label: "Lead", type: "color" },
  leadWeight: {
    default: 2,
    group: "Pencil",
    label: "Line weight",
    max: 5,
    min: 1,
    step: 0.25,
    type: "number",
  },
  autoPlay: { default: true, group: "Demo", label: "Auto-play", type: "boolean" },
  speed: { default: 1, group: "Demo", label: "Speed", max: 2, min: 0.5, step: 0.1, type: "number" },
} as const;

interface PreviewProps {
  autoPlay: boolean;
  caustics: number;
  centimetres: number;
  engraving: string;
  frost: number;
  grid: boolean;
  lead: string;
  leadWeight: number;
  light: number;
  paper: string;
  scale: number;
  snap: "coarse" | "fine" | "off";
  speed: number;
  tint: string;
}

const Preview = ({
  autoPlay = controls.autoPlay.default,
  caustics = controls.caustics.default,
  centimetres = controls.centimetres.default,
  engraving = controls.engraving.default,
  frost = controls.frost.default,
  grid = controls.grid.default,
  lead = controls.lead.default,
  leadWeight = controls.leadWeight.default,
  light = controls.light.default,
  paper = controls.paper.default,
  scale = controls.scale.default,
  snap = controls.snap.default,
  speed = controls.speed.default,
  tint = controls.tint.default,
}: Partial<PreviewProps>) => (
  <main className="flex h-dvh items-center justify-center overflow-hidden">
    <DraftingRuler
      key={String(autoPlay)}
      autoPlay={autoPlay}
      caustics={caustics}
      centimetres={centimetres}
      engraving={engraving}
      frost={frost}
      grid={grid}
      lead={lead}
      leadWeight={leadWeight}
      light={light}
      paper={paper}
      scale={scale}
      snap={snap}
      speed={speed}
      tint={tint}
    />
  </main>
);

export default Preview;
