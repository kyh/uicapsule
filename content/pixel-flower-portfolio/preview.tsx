"use client";

import { useEffect, useRef } from "react";

import { PixelFlowerPortfolio } from "./pixel-flower-portfolio";
import type { PixelGardenActions } from "./pixel-garden";
import type { Bloom } from "./sprites";

export const controls = {
  bloom: {
    default: "sunflower",
    group: "Flower",
    label: "Bloom",
    options: [
      { label: "Sunflower", value: "sunflower" },
      { label: "Poppy", value: "poppy" },
      { label: "Daisy", value: "daisy" },
      { label: "Cosmos", value: "cosmos" },
    ],
    type: "select",
  },
  lean: {
    default: 5,
    group: "Flower",
    label: "Lean to pointer",
    max: 9,
    min: 0,
    step: 1,
    type: "number",
  },
  shed: {
    default: 0.8,
    group: "Flower",
    label: "Petals shed",
    max: 1,
    min: 0,
    step: 0.05,
    type: "number",
  },
  growSpeed: {
    default: 1,
    group: "Flower",
    label: "Growth speed",
    max: 3,
    min: 0.3,
    step: 0.1,
    type: "number",
  },
  regrow: { default: 0, group: "Flower", label: "Grow again", type: "action" },
  scatter: {
    default: 7,
    group: "Meadow",
    label: "Small flowers",
    max: 14,
    min: 0,
    step: 1,
    type: "number",
  },
  wind: { default: 1, group: "Meadow", label: "Wind", max: 3, min: 0, step: 0.1, type: "number" },
  drift: { default: 1, group: "Meadow", label: "Drift", max: 3, min: 0, step: 0.1, type: "number" },
  background: { default: "#0044CC", group: "Meadow", label: "Blue", type: "color" },
  grid: { default: true, group: "Meadow", label: "Grid", type: "boolean" },
  name: { default: "delphine", group: "Copy", label: "Name", type: "text" },
  role: { default: "Creative developer", group: "Copy", label: "Role", type: "text" },
  autoPlay: { default: true, group: "Demo", label: "Plays by itself", type: "boolean" },
  gustEvery: {
    default: 5,
    group: "Demo",
    label: "Gust every (s)",
    max: 12,
    min: 3,
    step: 1,
    type: "number",
  },
} as const;

interface PreviewProps {
  autoPlay: boolean;
  background: string;
  bloom: Bloom;
  drift: number;
  grid: boolean;
  growSpeed: number;
  gustEvery: number;
  lean: number;
  name: string;
  regrow: number;
  role: string;
  scatter: number;
  shed: number;
  wind: number;
}

const Preview = ({
  autoPlay = controls.autoPlay.default,
  background = controls.background.default,
  bloom = controls.bloom.default,
  drift = controls.drift.default,
  grid = controls.grid.default,
  growSpeed = controls.growSpeed.default,
  gustEvery = controls.gustEvery.default,
  lean = controls.lean.default,
  name = controls.name.default,
  regrow = controls.regrow.default,
  role = controls.role.default,
  scatter = controls.scatter.default,
  shed = controls.shed.default,
  wind = controls.wind.default,
}: Partial<PreviewProps>) => {
  const actionsRef = useRef<PixelGardenActions>(null);
  useEffect(() => {
    if (regrow > 0) {
      actionsRef.current?.regrow();
    }
  }, [regrow]);

  return (
    <PixelFlowerPortfolio
      background={background}
      grid={grid}
      name={name}
      role={role}
      garden={{
        actionsRef,
        autoPlay,
        bloom,
        drift,
        growSpeed,
        gustEvery,
        lean,
        scatter,
        shed,
        wind,
      }}
    />
  );
};

export default Preview;
