"use client";

import { LightingConsole } from "./lighting-console";

export const controls = {
  scene: {
    default: "0",
    group: "Show",
    label: "Scene",
    options: [
      { label: "M1 Doors", value: "0" },
      { label: "M2 Dusk", value: "1" },
      { label: "M3 Tide", value: "2" },
      { label: "M4 Strike", value: "3" },
    ],
    type: "select",
  },
  fade: {
    default: 2.4,
    group: "Show",
    label: "Crossfade (s)",
    max: 8,
    min: 0.2,
    step: 0.1,
    type: "number",
  },
  hold: {
    default: 2.6,
    group: "Show",
    label: "Scene holds (s)",
    max: 12,
    min: 0.5,
    step: 0.1,
    type: "number",
  },
  autorun: { default: true, group: "Show", label: "Runs itself", type: "boolean" },
  haze: { default: 0.6, group: "Rig", label: "Haze", max: 1, min: 0, step: 0.05, type: "number" },
  showRig: { default: true, group: "Rig", label: "Rig", type: "boolean" },
  accent: { default: "#e84a1b", group: "Desk", label: "Accent", type: "color" },
  led: { default: "#4af626", group: "Desk", label: "Lamps", type: "color" },
  name: { default: "DMX-FIELD", group: "Desk", label: "Name", type: "text" },
} as const;

interface PreviewProps {
  accent: string;
  autorun: boolean;
  fade: number;
  haze: number;
  hold: number;
  led: string;
  name: string;
  scene: "0" | "1" | "2" | "3";
  showRig: boolean;
}

const Preview = ({
  accent = controls.accent.default,
  autorun = controls.autorun.default,
  fade = controls.fade.default,
  haze = controls.haze.default,
  hold = controls.hold.default,
  led = controls.led.default,
  name = controls.name.default,
  scene = controls.scene.default,
  showRig = controls.showRig.default,
}: Partial<PreviewProps>) => (
  <LightingConsole
    key={String(autorun)}
    accent={accent}
    autorun={autorun}
    fade={fade}
    haze={haze}
    hold={hold}
    led={led}
    name={name}
    scene={Number(scene)}
    showRig={showRig}
  />
);

export default Preview;
