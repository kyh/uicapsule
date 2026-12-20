"use client";

import { BloubAvatars } from "./bloub-avatars";
import type { BloubLook, BloubView } from "./bloub-avatars";

const EXPRESSIONS = [
  "neutral",
  "attentive",
  "surprised",
  "excited",
  "happy",
  "laughing",
  "angry",
  "sad",
  "scared",
  "wary",
  "confused",
  "curious",
  "proud",
  "shy",
  "unimpressed",
  "sleepy",
] as const;

const COLORS = [
  "cream",
  "brown",
  "red",
  "orange",
  "amber",
  "green",
  "turquoise",
  "blue",
  "purple",
  "pink",
  "gray",
] as const;

export const controls = {
  view: {
    default: "cast",
    group: "Demo",
    label: "View",
    options: [
      { label: "Cast", value: "cast" },
      { label: "Stage", value: "stage" },
      { label: "In a chat", value: "chat" },
    ],
    type: "select",
  },
  look: {
    default: "both",
    group: "Demo",
    label: "Style",
    options: [
      { label: "Flat", value: "flat" },
      { label: "Plush", value: "plush" },
      { label: "Flat ↔ plush", value: "both" },
    ],
    type: "select",
  },
  gestureEvery: {
    default: 0.9,
    group: "Demo",
    label: "Gesture every (s)",
    max: 4,
    min: 0.2,
    step: 0.1,
    type: "number",
  },
  swapEvery: {
    default: 6,
    group: "Demo",
    label: "Swap style every (s)",
    max: 15,
    min: 2,
    step: 0.5,
    type: "number",
  },
  follow: { default: true, group: "Demo", label: "Watch the cursor", type: "boolean" },
  size: {
    default: 112,
    group: "Avatar",
    label: "Size",
    max: 160,
    min: 40,
    step: 4,
    type: "number",
  },
  expression: {
    default: "mixed",
    group: "Avatar",
    label: "Expression",
    options: [{ label: "Mixed", value: "mixed" }, ...EXPRESSIONS],
    type: "select",
  },
  color: {
    default: "mixed",
    group: "Avatar",
    label: "Body color",
    options: [{ label: "Mixed", value: "mixed" }, ...COLORS],
    type: "select",
  },
  transition: {
    default: "flip",
    group: "Avatar",
    label: "Plush transition",
    options: ["flip", "pop", "warp", "dissolve", "cut"],
    type: "select",
  },
  paper: { default: "#f9f9f9", group: "Color", label: "Flat eyes", type: "color" },
  backdrop: { default: "#141218", group: "Color", label: "Backdrop", type: "color" },
} as const;

type Expression = (typeof EXPRESSIONS)[number] | "mixed";

type Transition = (typeof controls.transition.options)[number];

interface PreviewProps {
  backdrop: string;
  color: string;
  expression: Expression;
  follow: boolean;
  gestureEvery: number;
  look: BloubLook;
  paper: string;
  size: number;
  swapEvery: number;
  transition: Transition;
  view: BloubView;
}

const Preview = ({
  backdrop = controls.backdrop.default,
  color = controls.color.default,
  expression = controls.expression.default,
  follow = controls.follow.default,
  gestureEvery = controls.gestureEvery.default,
  look = controls.look.default,
  paper = controls.paper.default,
  size = controls.size.default,
  swapEvery = controls.swapEvery.default,
  transition = controls.transition.default,
  view = controls.view.default,
}: Partial<PreviewProps>) => (
  <main
    className="flex min-h-dvh w-full items-center justify-center overflow-hidden p-6"
    style={{
      background: `radial-gradient(ellipse at 50% 40%, color-mix(in oklab, ${backdrop} 80%, white) 0%, ${backdrop} 70%)`,
    }}
  >
    <BloubAvatars
      color={color}
      expression={expression}
      follow={follow}
      gestureEvery={gestureEvery}
      look={look}
      paper={paper}
      size={size}
      swapEvery={swapEvery}
      transition={transition}
      view={view}
    />
  </main>
);

export default Preview;
