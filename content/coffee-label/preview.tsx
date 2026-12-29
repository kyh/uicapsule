"use client";

import { CoffeeLabel } from "./coffee-label";

export const controls = {
  origin: {
    default: "araku",
    group: "Label",
    label: "Origin",
    options: [
      { label: "Araku Valley", value: "araku" },
      { label: "Coorg", value: "coorg" },
      { label: "Chikmagalur", value: "chikmagalur" },
      { label: "Malabar Coast", value: "malabar" },
    ],
    type: "select",
  },
  brand: { default: "April Origin", group: "Label", label: "Roaster", type: "text" },
  paper: { default: "#f8f6f1", group: "Label", label: "Paper", type: "color" },
  background: { default: "#e6e2dd", group: "Label", label: "Table", type: "color" },
  showStrokes: { default: true, group: "Label", label: "Ink drawing", type: "boolean" },
  showPalette: { default: true, group: "Label", label: "Paint dabs", type: "boolean" },
  seed: { default: 4, group: "Watercolour", label: "Seed", max: 99, min: 1, type: "seed" },
  roughness: {
    default: 1,
    group: "Watercolour",
    label: "Ragged edges",
    max: 2.5,
    min: 0,
    step: 0.1,
    type: "number",
  },
  pigment: {
    default: 1,
    group: "Watercolour",
    label: "Pigment",
    max: 1.5,
    min: 0.3,
    step: 0.05,
    type: "number",
  },
  grain: {
    default: 0.6,
    group: "Watercolour",
    label: "Paper tooth",
    max: 1,
    min: 0,
    step: 0.05,
    type: "number",
  },
  duration: {
    default: 2.6,
    group: "Motion",
    label: "Bleed (s)",
    max: 5,
    min: 0.8,
    step: 0.1,
    type: "number",
  },
  autoPlay: { default: true, group: "Motion", label: "Auto-change", type: "boolean" },
  interval: {
    default: 4,
    group: "Motion",
    label: "Interval (s)",
    max: 10,
    min: 2,
    step: 0.2,
    type: "number",
  },
} as const;

interface PreviewProps {
  autoPlay: boolean;
  background: string;
  brand: string;
  duration: number;
  grain: number;
  interval: number;
  origin: "araku" | "coorg" | "chikmagalur" | "malabar";
  paper: string;
  pigment: number;
  roughness: number;
  seed: number;
  showPalette: boolean;
  showStrokes: boolean;
}

const Preview = ({
  autoPlay = controls.autoPlay.default,
  background = controls.background.default,
  brand = controls.brand.default,
  duration = controls.duration.default,
  grain = controls.grain.default,
  interval = controls.interval.default,
  origin = controls.origin.default,
  paper = controls.paper.default,
  pigment = controls.pigment.default,
  roughness = controls.roughness.default,
  seed = controls.seed.default,
  showPalette = controls.showPalette.default,
  showStrokes = controls.showStrokes.default,
}: Partial<PreviewProps>) => (
  <main
    className="flex h-dvh items-center justify-center overflow-hidden"
    style={{ backgroundColor: background }}
  >
    <CoffeeLabel
      key={origin}
      autoPlay={autoPlay}
      brand={brand}
      defaultOrigin={origin}
      duration={duration}
      grain={grain}
      interval={interval}
      paper={paper}
      pigment={pigment}
      roughness={roughness}
      seed={seed}
      showPalette={showPalette}
      showStrokes={showStrokes}
      className="text-[min(3.85vw,2.18dvh)]"
    />
  </main>
);

export default Preview;
