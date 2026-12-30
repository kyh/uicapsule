"use client";

import { SpectrumDial } from "./spectrum-dial";

export const controls = {
  startHour: {
    default: 9,
    group: "Dial",
    label: "Start hour",
    max: 23,
    min: 0,
    step: 1,
    type: "number",
  },
  step: {
    default: "15",
    group: "Dial",
    label: "Step",
    options: [
      { label: "5 min", value: "5" },
      { label: "15 min", value: "15" },
      { label: "1 hour", value: "60" },
    ],
    type: "select",
  },
  detents: {
    default: 0.6,
    group: "Dial",
    label: "Detents",
    max: 1,
    min: 0,
    step: 0.05,
    type: "number",
  },
  inertia: {
    default: 0.6,
    group: "Dial",
    label: "Inertia",
    max: 1,
    min: 0,
    step: 0.05,
    type: "number",
  },
  bounce: {
    default: 0.16,
    group: "Dial",
    label: "Bounce",
    max: 0.6,
    min: 0,
    step: 0.02,
    type: "number",
  },
  ring: { default: true, group: "Dial", label: "Dot ring", type: "boolean" },
  reach: {
    default: 1,
    group: "Light",
    label: "Spread",
    max: 1.5,
    min: 0.5,
    step: 0.05,
    type: "number",
  },
  hue: {
    default: 0,
    group: "Light",
    label: "Hue shift",
    max: 360,
    min: 0,
    step: 1,
    type: "number",
  },
  dispersion: {
    default: 0.6,
    group: "Light",
    label: "Dispersion",
    max: 1,
    min: 0,
    step: 0.05,
    type: "number",
  },
  drift: {
    default: 0.4,
    group: "Light",
    label: "Drift",
    max: 1,
    min: 0,
    step: 0.05,
    type: "number",
  },
  grain: {
    default: 0.3,
    group: "Light",
    label: "Grain",
    max: 1,
    min: 0,
    step: 0.05,
    type: "number",
  },
  radius: {
    default: 16,
    group: "Demo",
    label: "Corner radius",
    max: 80,
    min: 0,
    step: 1,
    type: "number",
  },
  format: {
    default: "24h",
    group: "Demo",
    label: "Clock",
    options: [
      { label: "24-hour", value: "24h" },
      { label: "12-hour", value: "12h" },
    ],
    type: "select",
  },
  autoplay: { default: true, group: "Demo", label: "Autoplay", type: "boolean" },
  pace: { default: 1, group: "Demo", label: "Pause", max: 5, min: 0.2, step: 0.1, type: "number" },
} as const;

interface PreviewProps {
  autoplay: boolean;
  bounce: number;
  detents: number;
  dispersion: number;
  drift: number;
  format: "12h" | "24h";
  grain: number;
  hue: number;
  inertia: number;
  pace: number;
  radius: number;
  reach: number;
  ring: boolean;
  startHour: number;
  step: "5" | "15" | "60";
}

const Preview = ({
  autoplay = controls.autoplay.default,
  bounce = controls.bounce.default,
  detents = controls.detents.default,
  dispersion = controls.dispersion.default,
  drift = controls.drift.default,
  format = controls.format.default,
  grain = controls.grain.default,
  hue = controls.hue.default,
  inertia = controls.inertia.default,
  pace = controls.pace.default,
  radius = controls.radius.default,
  reach = controls.reach.default,
  ring = controls.ring.default,
  startHour = controls.startHour.default,
  step = controls.step.default,
}: Partial<PreviewProps>) => (
  <main className="flex h-dvh items-center justify-center overflow-hidden bg-white">
    <SpectrumDial
      key={startHour}
      autoplay={autoplay}
      bounce={bounce}
      defaultValue={startHour * 60}
      detents={detents}
      dispersion={dispersion}
      drift={drift}
      format={format}
      grain={grain}
      hue={hue}
      inertia={inertia}
      pace={pace}
      reach={reach}
      ring={ring}
      step={Number(step)}
      style={{ borderRadius: radius }}
      className="w-[min(760px,92vw,106dvh)] shadow-[0_0_0_1px_rgb(20_16_60/0.05),0_24px_60px_-20px_rgb(60_50_140/0.28)]"
    />
  </main>
);

export default Preview;
