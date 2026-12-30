"use client";

import { DEFAULT_SECTIONS, RadialDialMenu } from "./radial-dial-menu";

export const controls = {
  items: {
    default: 7,
    group: "Layout",
    label: "Items",
    max: 7,
    min: 3,
    type: "stepper",
  },
  size: {
    default: 540,
    group: "Layout",
    label: "Dish size",
    max: 620,
    min: 360,
    step: 10,
    type: "number",
  },
  open: {
    default: "none",
    group: "Layout",
    label: "Starts on",
    options: [
      { label: "Closed", value: "none" },
      { label: "Tasks", value: "tasks" },
      { label: "Browser", value: "browser" },
      { label: "Menu", value: "menu" },
    ],
    type: "select",
  },
  showLabel: { default: true, group: "Layout", label: "Name on knob", type: "boolean" },
  lightColor: { default: "#ffffff", group: "Color", label: "Light", type: "color" },
  knobColor: { default: "#e2e2e2", group: "Color", label: "Knob", type: "color" },
  dishColor: { default: "#131316", group: "Color", label: "Dish", type: "color" },
  accentColor: { default: "#60a5fa", group: "Color", label: "Open entry", type: "color" },
  background: { default: "#0c0c0e", group: "Color", label: "Background", type: "color" },
  autoPlay: { default: true, group: "Motion", label: "Play by itself", type: "boolean" },
  lean: {
    default: 1,
    group: "Motion",
    label: "Knob lean",
    max: 1.8,
    min: 0,
    step: 0.1,
    type: "number",
  },
  stiffness: {
    default: 340,
    group: "Motion",
    label: "Lean stiffness",
    max: 900,
    min: 80,
    step: 20,
    type: "number",
  },
  damping: {
    default: 17,
    group: "Motion",
    label: "Lean damping",
    max: 50,
    min: 6,
    step: 1,
    type: "number",
  },
} as const;

interface PreviewProps {
  accentColor: string;
  autoPlay: boolean;
  background: string;
  damping: number;
  dishColor: string;
  items: number;
  knobColor: string;
  lean: number;
  lightColor: string;
  open: "browser" | "menu" | "none" | "tasks";
  showLabel: boolean;
  size: number;
  stiffness: number;
}

const Preview = ({
  accentColor = controls.accentColor.default,
  autoPlay = controls.autoPlay.default,
  background = controls.background.default,
  damping = controls.damping.default,
  dishColor = controls.dishColor.default,
  items = controls.items.default,
  knobColor = controls.knobColor.default,
  lean = controls.lean.default,
  lightColor = controls.lightColor.default,
  open = controls.open.default,
  showLabel = controls.showLabel.default,
  size = controls.size.default,
  stiffness = controls.stiffness.default,
}: Partial<PreviewProps>) => (
  <main
    className="relative flex h-dvh items-center justify-center overflow-hidden p-5"
    style={{ backgroundColor: background }}
  >
    <div
      aria-hidden
      className="pointer-events-none absolute top-1/2 left-1/4 size-96 -translate-y-1/2 rounded-full bg-purple-900/10 blur-[100px]"
    />
    <div
      aria-hidden
      className="pointer-events-none absolute right-1/4 bottom-1/4 size-[500px] rounded-full bg-blue-900/10 blur-[120px]"
    />
    <RadialDialMenu
      key={`${open}:${String(items)}`}
      accentColor={accentColor}
      autoPlay={autoPlay}
      defaultValue={open === "none" ? null : open}
      dishColor={dishColor}
      knobColor={knobColor}
      lean={lean}
      lightColor={lightColor}
      sections={
        items === DEFAULT_SECTIONS.length
          ? DEFAULT_SECTIONS
          : DEFAULT_SECTIONS.slice(0, items).map((section) => ({ ...section, angle: undefined }))
      }
      showLabel={showLabel}
      size={size}
      spring={{ damping, stiffness }}
    />
  </main>
);

export default Preview;
