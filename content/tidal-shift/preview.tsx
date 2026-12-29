"use client";

import { TidalShift } from "./tidal-shift";

export const controls = {
  speed: {
    default: 1.1,
    group: "Tide",
    label: "Hours per second",
    max: 6,
    min: 0,
    step: 0.1,
    type: "number",
  },
  moon: {
    default: "gibbous",
    group: "Tide",
    label: "Moon",
    options: [
      { label: "New", value: "new" },
      { label: "First quarter", value: "quarter" },
      { label: "Waxing gibbous", value: "gibbous" },
      { label: "Full", value: "full" },
      { label: "Waning crescent", value: "crescent" },
    ],
    type: "select",
  },
  moonPull: {
    default: 1.7,
    group: "Tide",
    label: "Moon's pull (m)",
    max: 2.4,
    min: 0,
    step: 0.1,
    type: "number",
  },
  sunPull: {
    default: 0.6,
    group: "Tide",
    label: "Sun's pull (m)",
    max: 1.6,
    min: 0,
    step: 0.1,
    type: "number",
  },
  pixel: { default: 4, group: "Sea", label: "Pixel", max: 12, min: 2, step: 1, type: "number" },
  density: {
    default: 0.62,
    group: "Sea",
    label: "Ink in the water",
    max: 1,
    min: 0,
    step: 0.02,
    type: "number",
  },
  noise: {
    default: 0.02,
    group: "Sea",
    label: "Spray",
    max: 0.2,
    min: 0,
    step: 0.005,
    type: "number",
  },
  wake: { default: 1, group: "Sea", label: "Wake", max: 2, min: 0, step: 0.1, type: "number" },
  moonSize: {
    default: 80,
    group: "Sea",
    label: "Moon size",
    max: 120,
    min: 20,
    step: 2,
    type: "number",
  },
  grid: { default: true, group: "Plate", label: "Chart grid", type: "boolean" },
  ink: { default: "#180085", group: "Plate", label: "Ink", type: "color" },
  paper: { default: "#f7f7f2", group: "Plate", label: "Paper", type: "color" },
  background: { default: "#e0e0e0", group: "Plate", label: "Background", type: "color" },
  bulletin: {
    default:
      "SEAS ARE RISING — DATA STREAM 04-B — MONITORING STATION ALPHA — NO ANOMALIES DETECTED —",
    group: "Plate",
    label: "Bulletin",
    type: "text",
  },
} as const;

interface PreviewProps {
  background: string;
  bulletin: string;
  density: number;
  grid: boolean;
  ink: string;
  moon: (typeof controls.moon.options)[number]["value"];
  moonPull: number;
  moonSize: number;
  noise: number;
  paper: string;
  pixel: number;
  speed: number;
  sunPull: number;
  wake: number;
}

const STARTS = {
  crescent: "2026-04-13T06:30:00Z",
  full: "2026-04-02T22:30:00Z",
  gibbous: "2026-03-29T18:10:00Z",
  new: "2026-04-17T10:30:00Z",
  quarter: "2026-03-25T16:30:00Z",
} satisfies Record<PreviewProps["moon"], string>;

const Preview = ({
  background = controls.background.default,
  bulletin = controls.bulletin.default,
  density = controls.density.default,
  grid = controls.grid.default,
  ink = controls.ink.default,
  moon = controls.moon.default,
  moonPull = controls.moonPull.default,
  moonSize = controls.moonSize.default,
  noise = controls.noise.default,
  paper = controls.paper.default,
  pixel = controls.pixel.default,
  speed = controls.speed.default,
  sunPull = controls.sunPull.default,
  wake = controls.wake.default,
}: Partial<PreviewProps>) => (
  <main
    className="flex h-dvh items-center justify-center overflow-hidden"
    style={{ backgroundColor: background }}
  >
    <TidalShift
      key={moon}
      bulletin={bulletin}
      density={density}
      grid={grid}
      ink={ink}
      moonPull={moonPull}
      moonSize={moonSize}
      noise={noise}
      paper={paper}
      pixel={pixel}
      speed={speed}
      start={STARTS[moon]}
      style={{ width: "min(440px, calc(100vw - 32px), calc((100dvh - 32px) * 0.68))" }}
      sunPull={sunPull}
      wake={wake}
    />
  </main>
);

export default Preview;
