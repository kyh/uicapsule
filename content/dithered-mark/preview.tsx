"use client";

import { DitheredMark } from "./dithered-mark";

export const controls = {
  pattern: {
    default: "stipple",
    group: "Dither",
    label: "Pattern",
    options: [
      { label: "Stipple", value: "stipple" },
      { label: "Static", value: "static" },
      { label: "Ordered", value: "ordered" },
    ],
    type: "select",
  },
  grain: {
    default: 1,
    group: "Dither",
    label: "Dot size",
    max: 5,
    min: 0.5,
    step: 0.25,
    type: "number",
  },
  contrast: {
    default: 1.35,
    group: "Dither",
    label: "Contrast",
    max: 3,
    min: 0.5,
    step: 0.05,
    type: "number",
  },
  fill: {
    default: 0.2,
    group: "Dither",
    label: "Fill light",
    max: 1,
    min: 0,
    step: 0.05,
    type: "number",
  },
  light: { default: { x: 1, y: 0 }, group: "Mark", label: "Light", type: "pad" },
  bend: {
    default: 25,
    group: "Mark",
    label: "Curve bend",
    max: 50,
    min: -50,
    step: 1,
    type: "number",
  },
  mirror: { default: true, group: "Mark", label: "Mirror handles", type: "boolean" },
  guides: { default: true, group: "Mark", label: "Bezier guides", type: "boolean" },
  autoPlay: { default: true, group: "Motion", label: "Auto-play", type: "boolean" },
  speed: {
    default: 1,
    group: "Motion",
    label: "Speed",
    max: 3,
    min: 0.25,
    step: 0.25,
    type: "number",
  },
  ink: { default: "#111111", group: "Brand", label: "Ink", type: "color" },
  paper: { default: "#eae6df", group: "Brand", label: "Paper", type: "color" },
  name: {
    default: "zolune",
    group: "Brand",
    label: "Wordmark",
    placeholder: "Brand name",
    type: "text",
  },
} as const;

interface PreviewProps {
  autoPlay: boolean;
  bend: number;
  contrast: number;
  fill: number;
  grain: number;
  guides: boolean;
  ink: string;
  light: { x: number; y: number };
  mirror: boolean;
  name: string;
  paper: string;
  pattern: "ordered" | "static" | "stipple";
  speed: number;
}

const Preview = ({
  autoPlay = controls.autoPlay.default,
  bend = controls.bend.default,
  contrast = controls.contrast.default,
  fill = controls.fill.default,
  grain = controls.grain.default,
  guides = controls.guides.default,
  ink = controls.ink.default,
  light = controls.light.default,
  mirror = controls.mirror.default,
  name = controls.name.default,
  paper = controls.paper.default,
  pattern = controls.pattern.default,
  speed = controls.speed.default,
}: Partial<PreviewProps>) => (
  <main
    className="flex h-dvh items-center justify-center overflow-auto p-3 sm:p-4"
    style={{ backgroundColor: ink }}
  >
    <DitheredMark
      autoPlay={autoPlay}
      contrast={contrast}
      curve={[
        { x: 50 + bend, y: 25 },
        { x: 50 - bend, y: 75 },
      ]}
      fill={fill}
      grain={grain}
      guides={guides}
      ink={ink}
      light={{ x: light.x, y: -light.y }}
      mirror={mirror}
      name={name}
      paper={paper}
      pattern={pattern}
      speed={speed}
    />
  </main>
);

export default Preview;
