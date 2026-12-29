"use client";

import { useReducer } from "react";
import { GooeyChart, GooeyChartHeader, GooeyChartLegend, GooeyChartStage } from "./gooey-chart";

const NAMES = [
  { color: "#ff3366", id: "core", label: "Core Cognitive" },
  { color: "#00e5ff", id: "buffer", label: "Sensory Buffer" },
  { color: "#ff8800", id: "uplink", label: "Neural Uplink" },
  { color: "#b2ff05", id: "noise", label: "Latent Noise" },
  { color: "#a855ff", id: "archive", label: "Dream Archive" },
  { color: "#ffd84d", id: "reflex", label: "Reflex Cache" },
];

const READINGS = {
  even: [25, 24, 26, 25, 22, 20],
  launch: [42, 28, 18, 12, 9, 6],
  migration: [16, 47, 9, 28, 12, 15],
  runaway: [12, 9, 71, 8, 6, 4],
} as const;

const ORDER = ["launch", "migration", "even", "runaway"] as const;

export const controls = {
  reading: {
    default: "launch",
    group: "Data",
    label: "Reading",
    options: ["launch", "migration", "even", "runaway"],
    type: "select",
  },
  count: { default: 4, group: "Data", label: "Blobs", max: 6, min: 2, type: "stepper" },
  unit: { default: "TB", group: "Data", label: "Unit", placeholder: "TB", type: "text" },
  title: {
    default: "Viscous Mass Index",
    group: "Data",
    label: "Title",
    placeholder: "Viscous Mass Index",
    type: "text",
  },
  viscosity: {
    default: 0.15,
    group: "Goo",
    label: "Viscosity",
    max: 0.4,
    min: 0.03,
    step: 0.01,
    type: "number",
  },
  stretch: {
    default: 0.4,
    group: "Goo",
    label: "Stretch",
    max: 0.8,
    min: 0.05,
    step: 0.05,
    type: "number",
  },
  pull: {
    default: 0.3,
    group: "Goo",
    label: "Pull apart",
    max: 0.7,
    min: 0,
    step: 0.02,
    type: "number",
  },
  swell: {
    default: 0.16,
    group: "Goo",
    label: "Swell",
    max: 0.4,
    min: 0,
    step: 0.02,
    type: "number",
  },
  drift: { default: 1, group: "Goo", label: "Drift", max: 3, min: 0, step: 0.1, type: "number" },
  gloss: { default: 1, group: "Light", label: "Gloss", max: 2, min: 0, step: 0.1, type: "number" },
  glow: { default: 1, group: "Light", label: "Glow", max: 2.5, min: 0, step: 0.1, type: "number" },
  background: { default: "#050505", group: "Light", label: "Background", type: "color" },
  autoPlay: { default: true, group: "Demo", label: "Auto tour", type: "boolean" },
  liveData: { default: true, group: "Demo", label: "Change the data", type: "boolean" },
} as const;

interface PreviewProps {
  reading: keyof typeof READINGS;
  count: number;
  unit: string;
  title: string;
  viscosity: number;
  stretch: number;
  pull: number;
  swell: number;
  drift: number;
  gloss: number;
  glow: number;
  background: string;
  autoPlay: boolean;
  liveData: boolean;
}

const Preview = ({
  reading = controls.reading.default,
  count = controls.count.default,
  unit = controls.unit.default,
  title = controls.title.default,
  viscosity = controls.viscosity.default,
  stretch = controls.stretch.default,
  pull = controls.pull.default,
  swell = controls.swell.default,
  drift = controls.drift.default,
  gloss = controls.gloss.default,
  glow = controls.glow.default,
  background = controls.background.default,
  autoPlay = controls.autoPlay.default,
  liveData = controls.liveData.default,
}: Partial<PreviewProps>) => {
  const [laps, addLap] = useReducer((lap: number) => lap + 1, 0);

  const shown =
    ORDER.at((ORDER.indexOf(reading) + (liveData ? laps : 0)) % ORDER.length) ?? reading;

  const items = NAMES.slice(0, count).map((name, index) => ({
    ...name,
    value: READINGS[shown].at(index) ?? 0,
  }));

  return (
    <main
      className="relative flex h-dvh items-center justify-center overflow-hidden bg-[linear-gradient(to_right,rgb(255_255_255/0.02)_1px,transparent_1px),linear-gradient(to_bottom,rgb(255_255_255/0.02)_1px,transparent_1px),radial-gradient(circle_at_50%_0%,rgb(255_255_255/0.085)_0%,transparent_70%)] bg-size-[40px_40px,40px_40px,auto]"
      style={{ backgroundColor: background }}
    >
      <link
        rel="stylesheet"
        href="https://fonts.googleapis.com/css2?family=Inter:wght@500;600&family=JetBrains+Mono:wght@400;700&display=swap"
        precedence="default"
      />
      <GooeyChart
        className="w-[min(420px,92vw)] [zoom:min(1.12,max(1,tan(atan2(94dvh,560px))))]"
        autoPlay={autoPlay}
        drift={drift}
        gloss={gloss}
        glow={glow}
        items={items}
        pull={pull}
        stretch={stretch}
        swell={swell}
        unit={unit}
        viscosity={viscosity}
        onAutoPlayLap={addLap}
      >
        <GooeyChartHeader title={title} />
        <GooeyChartStage />
        <GooeyChartLegend />
      </GooeyChart>
    </main>
  );
};

export default Preview;
