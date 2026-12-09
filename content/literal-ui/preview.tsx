"use client";

import { LiteralUi } from "./literal-ui";
import type { Pun } from "./literal-ui";

export const controls = {
  view: {
    default: "stage",
    label: "View",
    options: [
      { label: "Stage", value: "stage" },
      { label: "Grid", value: "grid" },
    ],
    type: "select",
  },
  pun: {
    default: "toast",
    label: "Start at",
    options: [
      { label: "Toast", value: "toast" },
      { label: "Button", value: "button" },
      { label: "Menu", value: "menu" },
      { label: "Cookie", value: "cookie" },
      { label: "Switch", value: "switch" },
      { label: "Spinner", value: "spinner" },
      { label: "Container", value: "container" },
    ],
    type: "select",
  },
  tour: { default: true, label: "Auto tour", type: "boolean" },
  interval: { default: 2.2, label: "Seconds per pun", max: 6, min: 1.6, step: 0.1, type: "number" },
  size: {
    default: "md",
    label: "Size",
    options: [
      { label: "Medium", value: "md" },
      { label: "Large", value: "lg" },
    ],
    type: "select",
  },
  theme: {
    default: "light",
    label: "Theme",
    options: [
      { label: "Light", value: "light" },
      { label: "Dark", value: "dark" },
    ],
    type: "select",
  },
} as const;

interface PreviewProps {
  view: "stage" | "grid";
  pun: Pun;
  tour: boolean;
  interval: number;
  size: "md" | "lg";
  theme: "light" | "dark";
}

const Preview = ({
  view = controls.view.default,
  pun = controls.pun.default,
  tour = controls.tour.default,
  interval = controls.interval.default,
  size = controls.size.default,
  theme = controls.theme.default,
}: Partial<PreviewProps>) => (
  <LiteralUi
    className="min-h-dvh"
    view={view}
    pun={pun}
    tour={tour}
    interval={interval}
    size={size}
    theme={theme}
  />
);

export default Preview;
