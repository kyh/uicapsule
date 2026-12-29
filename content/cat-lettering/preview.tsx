"use client";

import { CatLettering } from "./cat-lettering";

export const controls = {
  text: { default: "Prowl", group: "Word", label: "Text", placeholder: "Prowl", type: "text" },
  lineLength: {
    default: 9,
    group: "Word",
    label: "Letters per line",
    max: 14,
    min: 3,
    step: 1,
    type: "number",
  },
  gap: {
    default: 13,
    group: "Word",
    label: "Letter gap",
    max: 48,
    min: -4,
    step: 1,
    type: "number",
  },
  roughness: {
    default: 1,
    group: "Cut",
    label: "Rough edges",
    max: 2.4,
    min: 0,
    step: 0.1,
    type: "number",
  },
  wobble: {
    default: 1,
    group: "Cut",
    label: "Crooked",
    max: 3,
    min: 0,
    step: 0.1,
    type: "number",
  },
  nicks: { default: 2, group: "Cut", label: "Nicks", max: 5, min: 0, step: 1, type: "number" },
  nickSize: {
    default: 1,
    group: "Cut",
    label: "Nick size",
    max: 1.6,
    min: 0.5,
    step: 0.1,
    type: "number",
  },
  seed: { default: 19, group: "Cut", label: "Seed", max: 99, min: 1, type: "seed" },
  speed: {
    default: 1,
    group: "Cat",
    label: "Prowl speed",
    max: 3,
    min: 0,
    step: 0.1,
    type: "number",
  },
  swing: {
    default: 20,
    group: "Cat",
    label: "Swat force",
    max: 40,
    min: 4,
    step: 1,
    type: "number",
  },
  heal: {
    default: 12,
    group: "Cat",
    label: "Scratches heal after",
    max: 60,
    min: 2,
    step: 1,
    type: "number",
  },
  autoPlay: { default: true, group: "Cat", label: "Plays by itself", type: "boolean" },
  letterColor: { default: "#ffb7b2", group: "Color", label: "Letters", type: "color" },
  catColor: { default: "#0f0a0d", group: "Color", label: "Cat", type: "color" },
  eyeColor: { default: "#ffb300", group: "Color", label: "Eyes", type: "color" },
  background: { default: "#0e6b58", group: "Color", label: "Background", type: "color" },
} as const;

interface PreviewProps {
  autoPlay: boolean;
  background: string;
  catColor: string;
  eyeColor: string;
  gap: number;
  heal: number;
  letterColor: string;
  lineLength: number;
  nickSize: number;
  nicks: number;
  roughness: number;
  seed: number;
  speed: number;
  swing: number;
  text: string;
  wobble: number;
}

const Preview = ({
  autoPlay = controls.autoPlay.default,
  background = controls.background.default,
  catColor = controls.catColor.default,
  eyeColor = controls.eyeColor.default,
  gap = controls.gap.default,
  heal = controls.heal.default,
  letterColor = controls.letterColor.default,
  lineLength = controls.lineLength.default,
  nickSize = controls.nickSize.default,
  nicks = controls.nicks.default,
  roughness = controls.roughness.default,
  seed = controls.seed.default,
  speed = controls.speed.default,
  swing = controls.swing.default,
  text = controls.text.default,
  wobble = controls.wobble.default,
}: Partial<PreviewProps>) => (
  <main
    className="flex h-dvh items-center justify-center overflow-hidden"
    style={{ backgroundColor: background }}
  >
    <CatLettering
      autoPlay={autoPlay}
      catColor={catColor}
      className="h-[84dvh] w-[92vw]"
      eyeColor={eyeColor}
      gap={gap}
      heal={heal}
      letterColor={letterColor}
      lineLength={lineLength}
      nickSize={nickSize}
      nicks={nicks}
      roughness={roughness}
      seed={seed}
      speed={speed}
      swing={swing}
      text={text}
      wobble={wobble}
    />
  </main>
);

export default Preview;
