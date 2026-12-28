"use client";

import { BloubAvatars } from "./bloub-avatars";
import type { BloubMaterial, BloubView } from "./bloub-avatars";

const EXPRESSIONS = [
  "natural",
  "focus",
  "curious",
  "unsure",
  "smile",
  "surprise",
  "concern",
  "firm",
  "drowsy",
] as const;

const COLORS = [
  "ink",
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
  material: {
    default: "cycle",
    group: "Demo",
    label: "Material",
    options: [
      { label: "Cycle all four", value: "cycle" },
      { label: "Flat", value: "flat" },
      { label: "Plush", value: "plush" },
      { label: "Sticker", value: "sticker" },
      { label: "Matrix", value: "matrix" },
    ],
    type: "select",
  },
  gestureEvery: {
    default: 0.8,
    group: "Demo",
    label: "Gesture every (s)",
    max: 4,
    min: 0.2,
    step: 0.1,
    type: "number",
  },
  swapEvery: {
    default: 4,
    group: "Demo",
    label: "Swap material every (s)",
    max: 15,
    min: 2,
    step: 0.5,
    type: "number",
  },
  follow: { default: true, group: "Demo", label: "Watch the cursor", type: "boolean" },
  brush: { default: false, group: "Demo", label: "Brush plush fur", type: "boolean" },
  size: {
    default: 136,
    group: "Avatar",
    label: "Size",
    max: 200,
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
    options: [{ label: "Each shape's own", value: "mixed" }, ...COLORS],
    type: "select",
  },
  theme: {
    default: "dark",
    group: "Color",
    label: "Avatar theme",
    options: ["dark", "light"],
    type: "select",
  },
  backdrop: { default: "#141218", group: "Color", label: "Backdrop", type: "color" },
} as const;

type Expression = (typeof EXPRESSIONS)[number] | "mixed";

type Color = (typeof COLORS)[number] | "mixed";

interface PreviewProps {
  backdrop: string;
  brush: boolean;
  color: Color;
  expression: Expression;
  follow: boolean;
  gestureEvery: number;
  material: BloubMaterial;
  size: number;
  swapEvery: number;
  theme: "dark" | "light";
  view: BloubView;
}

const Preview = ({
  backdrop = controls.backdrop.default,
  brush = controls.brush.default,
  color = controls.color.default,
  expression = controls.expression.default,
  follow = controls.follow.default,
  gestureEvery = controls.gestureEvery.default,
  material = controls.material.default,
  size = controls.size.default,
  swapEvery = controls.swapEvery.default,
  theme = controls.theme.default,
  view = controls.view.default,
}: Partial<PreviewProps>) => (
  <main
    className="flex min-h-dvh w-full items-center justify-center overflow-hidden p-6"
    style={{
      background: `radial-gradient(ellipse 85% 70% at 50% 45%, color-mix(in oklab, ${backdrop} 72%, white) 0%, ${backdrop} 80%)`,
    }}
  >
    <BloubAvatars
      brush={brush}
      color={color}
      expression={expression}
      follow={follow}
      gestureEvery={gestureEvery}
      material={material}
      size={size}
      swapEvery={swapEvery}
      theme={theme}
      view={view}
    />
  </main>
);

export default Preview;
