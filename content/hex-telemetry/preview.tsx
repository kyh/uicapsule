"use client";

import { HexTelemetry } from "./hex-telemetry";

export const controls = {
  stepsPerSecond: {
    default: 6,
    group: "Run",
    label: "Steps per second",
    max: 20,
    min: 1,
    step: 0.5,
    type: "number",
  },
  shardEvery: {
    default: 90,
    group: "Run",
    label: "Steps per shard",
    max: 240,
    min: 30,
    step: 10,
    type: "number",
  },
  seed: { default: 7, group: "Run", label: "Seed", max: 99, min: 1, type: "seed" },
  tour: { default: true, group: "Run", label: "Demo while idle", type: "boolean" },
  window: {
    default: 110,
    group: "Layout",
    label: "Steps on the curve",
    max: 200,
    min: 30,
    step: 5,
    type: "number",
  },
  rows: { default: 14, group: "Layout", label: "Register rows", max: 16, min: 11, type: "stepper" },
  textSize: {
    default: 15,
    group: "Layout",
    label: "Text size",
    max: 17,
    min: 11,
    step: 0.5,
    type: "number",
  },
  lead: { default: true, group: "Layout", label: "Lead to the curve", type: "boolean" },
  ink: { default: "#ffffff", group: "Look", label: "Ink", type: "color" },
  background: { default: "#030303", group: "Look", label: "Panel", type: "color" },
  name: {
    default: "NEURAL_ENG",
    group: "Look",
    label: "System name",
    placeholder: "SYSTEM",
    type: "text",
  },
} as const;

interface PreviewProps {
  background: string;
  ink: string;
  lead: boolean;
  name: string;
  rows: number;
  seed: number;
  shardEvery: number;
  stepsPerSecond: number;
  textSize: number;
  tour: boolean;
  window: number;
}

const Preview = ({
  background = controls.background.default,
  ink = controls.ink.default,
  lead = controls.lead.default,
  name = controls.name.default,
  rows = controls.rows.default,
  seed = controls.seed.default,
  shardEvery = controls.shardEvery.default,
  stepsPerSecond = controls.stepsPerSecond.default,
  textSize = controls.textSize.default,
  tour = controls.tour.default,
  window = controls.window.default,
}: Partial<PreviewProps>) => (
  <main className="flex h-dvh items-center justify-center overflow-hidden bg-[#111] p-3">
    <HexTelemetry
      key={`${seed}-${shardEvery}`}
      background={background}
      className="max-w-[65.45em]"
      ink={ink}
      lead={lead}
      name={name}
      rows={rows}
      seed={seed}
      shardEvery={shardEvery}
      stepsPerSecond={stepsPerSecond}
      style={{ fontSize: `min(${textSize}px, max(11.5px, ${textSize * 0.125}vw))` }}
      tour={tour}
      window={window}
    />
  </main>
);

export default Preview;
