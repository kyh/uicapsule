"use client";

import {
  LiquidGlassOrb,
  LiquidGlassOrbHeader,
  LiquidGlassOrbReadouts,
  LiquidGlassOrbStage,
} from "./liquid-glass-orb";

export const controls = {
  tension: {
    default: 0.84,
    group: "Physics",
    label: "Surface tension",
    max: 1.6,
    min: 0.2,
    step: 0.02,
    type: "number",
  },
  viscosity: { default: 0.3, group: "Physics", max: 1, min: 0, step: 0.05, type: "number" },
  softness: { default: 1, group: "Physics", max: 1.6, min: 0.2, step: 0.05, type: "number" },
  autoPlay: { default: true, group: "Physics", label: "Self test when idle", type: "boolean" },
  refraction: {
    default: 1.52,
    group: "Glass",
    label: "Refraction index",
    max: 2.4,
    min: 1,
    step: 0.01,
    type: "number",
  },
  dispersion: { default: 0.42, group: "Glass", max: 1.2, min: 0, step: 0.02, type: "number" },
  ripple: {
    default: 1,
    group: "Glass",
    label: "Rim ripple",
    max: 2,
    min: 0,
    step: 0.05,
    type: "number",
  },
  iridescence: { default: 1, group: "Glass", max: 1.4, min: 0, step: 0.05, type: "number" },
  hue: {
    default: 0,
    group: "Glass",
    label: "Hue shift",
    max: 180,
    min: -180,
    step: 5,
    type: "number",
  },
  speed: {
    default: 1,
    group: "Glass",
    label: "Flow speed",
    max: 4,
    min: 0,
    step: 0.1,
    type: "number",
  },
  shadow: {
    default: 0.5,
    group: "Frame",
    label: "Shadow",
    max: 1.5,
    min: 0,
    step: 0.05,
    type: "number",
  },
  background: { default: "#f6f6f9", group: "Frame", type: "color" },
  specimen: {
    default: "OBJ.001_LIQUID_GLASS",
    group: "Frame",
    label: "Specimen",
    placeholder: "OBJ.001_LIQUID_GLASS",
    type: "text",
  },
} as const;

interface PreviewProps {
  tension: number;
  viscosity: number;
  softness: number;
  autoPlay: boolean;
  refraction: number;
  dispersion: number;
  ripple: number;
  iridescence: number;
  hue: number;
  speed: number;
  shadow: number;
  background: string;
  specimen: string;
}

const Preview = ({
  tension = controls.tension.default,
  viscosity = controls.viscosity.default,
  softness = controls.softness.default,
  autoPlay = controls.autoPlay.default,
  refraction = controls.refraction.default,
  dispersion = controls.dispersion.default,
  ripple = controls.ripple.default,
  iridescence = controls.iridescence.default,
  hue = controls.hue.default,
  speed = controls.speed.default,
  shadow = controls.shadow.default,
  background = controls.background.default,
  specimen = controls.specimen.default,
}: Partial<PreviewProps>) => (
  <main
    className="flex h-dvh items-center justify-center overflow-hidden bg-[radial-gradient(circle_at_50%_0%,#fff_0%,transparent_70%),radial-gradient(circle_at_50%_100%,#eaeaf2_0%,transparent_70%)]"
    style={{ backgroundColor: background }}
  >
    <link
      rel="stylesheet"
      href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;600&display=swap"
      precedence="default"
    />
    <LiquidGlassOrb
      className="w-[min(480px,92vw)] [zoom:min(1.2,tan(atan2(94dvh,600px)),max(1,tan(atan2(92vw,480px))))]"
      autoPlay={autoPlay}
      dispersion={dispersion}
      hue={hue}
      iridescence={iridescence}
      refraction={refraction}
      ripple={ripple}
      shadow={shadow}
      softness={softness}
      speed={speed}
      tension={tension}
      viscosity={viscosity}
    >
      <LiquidGlassOrbHeader specimen={specimen} />
      <LiquidGlassOrbStage />
      <LiquidGlassOrbReadouts />
    </LiquidGlassOrb>
  </main>
);

export default Preview;
