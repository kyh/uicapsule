"use client";

import { FinkelmanUi } from "./finkelman-ui";

export const controls = {
  set: {
    default: "loud-ui",
    group: "Library",
    label: "Set",
    options: [
      { label: "Loud UI", value: "loud-ui" },
      { label: "Moveset UI", value: "moveset-ui" },
      { label: "Fishbowl UI", value: "fishbowl-ui" },
      { label: "The Fellowship", value: "fellowship-ui" },
      { label: "Kaiju UI", value: "kaiju-ui" },
      { label: "Hangtag UI", value: "hangtag-ui" },
      { label: "Aura Clash UI", value: "aura-clash-ui" },
      { label: "Fruit Studio UI", value: "fruit-studio-ui" },
      { label: "Paradise OS UI", value: "paradise-os-ui" },
      { label: "Zen Sand UI", value: "zen-sand-ui" },
      { label: "Pinball UI", value: "pinball-ui" },
      { label: "Cockpit UI", value: "cockpit-ui" },
      { label: "Rubber Hose UI", value: "rubber-hose-ui" },
      { label: "Sakuga VFX", value: "sakuga-vfx" },
      { label: "Pixel Worlds", value: "pixel-worlds" },
    ],
    type: "select",
  },
  sound: { default: true, group: "Library", label: "Sound", type: "boolean" },
  speed: {
    default: 1,
    group: "Sakuga and Rubber Hose",
    label: "Speed",
    max: 2,
    min: 0.2,
    step: 0.05,
    type: "number",
  },
  hints: { default: true, group: "Sakuga and Rubber Hose", label: "Hints", type: "boolean" },
  toastMessage: {
    default: "Saved successfully!",
    group: "Sakuga and Rubber Hose",
    label: "Toast message",
    type: "text",
  },
  tooltipText: {
    default: "Helpful hint!",
    group: "Sakuga and Rubber Hose",
    label: "Tooltip text",
    type: "text",
  },
  primary: { default: "#8f8df7", group: "Sakuga", label: "Primary", type: "color" },
  accent: { default: "#ff5fa8", group: "Sakuga", label: "Accent", type: "color" },
  ink: { default: "#1d1a4a", group: "Sakuga", label: "Ink", type: "color" },
  shadow: { default: "#b8b3ff", group: "Sakuga", label: "Shadow", type: "color" },
  line: { default: "#5a4fd8", group: "Sakuga", label: "Effect line", type: "color" },
  radius: {
    default: 15,
    group: "Sakuga",
    label: "Radius",
    max: 26,
    min: 0,
    step: 1,
    type: "number",
  },
  outline: {
    default: 3.2,
    group: "Sakuga",
    label: "Outline",
    max: 5,
    min: 1.5,
    step: 0.1,
    type: "number",
  },
  tour: { default: true, group: "Rubber Hose", label: "Auto tour", type: "boolean" },
  film: { default: true, group: "Rubber Hose", label: "Film grain", type: "boolean" },
  size: {
    default: "default",
    group: "Rubber Hose",
    label: "Size",
    options: [
      { label: "Small", value: "sm" },
      { label: "Default", value: "default" },
      { label: "Large", value: "lg" },
    ],
    type: "select",
  },
} as const;

interface PreviewProps {
  set: string;
  sound: boolean;
  speed: number;
  hints: boolean;
  toastMessage: string;
  tooltipText: string;
  primary: string;
  accent: string;
  ink: string;
  shadow: string;
  line: string;
  radius: number;
  outline: number;
  tour: boolean;
  film: boolean;
  size: "sm" | "default" | "lg";
}

const Preview = ({
  set = controls.set.default,
  sound = controls.sound.default,
  speed = controls.speed.default,
  hints = controls.hints.default,
  toastMessage = controls.toastMessage.default,
  tooltipText = controls.tooltipText.default,
  primary = controls.primary.default,
  accent = controls.accent.default,
  ink = controls.ink.default,
  shadow = controls.shadow.default,
  line = controls.line.default,
  radius = controls.radius.default,
  outline = controls.outline.default,
  tour = controls.tour.default,
  film = controls.film.default,
  size = controls.size.default,
}: Partial<PreviewProps>) => {
  const shared = {
    speed,
    toastMessage: toastMessage || controls.toastMessage.default,
    tooltipText: tooltipText || controls.tooltipText.default,
  };

  return (
    <FinkelmanUi
      className="min-h-dvh"
      set={set}
      sound={sound}
      sakuga={{
        ...shared,
        hints,
        theme: { accent, ink, line, outline, primary, radius, shadow },
      }}
      rubberHose={{ ...shared, film, lines: hints, size, tour }}
    />
  );
};

export default Preview;
