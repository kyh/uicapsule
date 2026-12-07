"use client";

import { RubberHoseUi } from "./rubber-hose-ui";

export const controls = {
  tour: { default: true, group: "Demo", label: "Auto tour", type: "boolean" },
  speed: {
    default: 1,
    group: "Demo",
    label: "Speed",
    max: 2,
    min: 0.25,
    step: 0.05,
    type: "number",
  },
  size: {
    default: "default",
    group: "Look",
    label: "Size",
    options: [
      { label: "Small", value: "sm" },
      { label: "Default", value: "default" },
      { label: "Large", value: "lg" },
    ],
    type: "select",
  },
  paper: { default: "#ecd7ac", group: "Look", label: "Paper", type: "color" },
  film: { default: true, group: "Look", label: "Film grain", type: "boolean" },
  lines: { default: true, group: "Copy", label: "Character lines", type: "boolean" },
  toastMessage: {
    default: "Saved successfully!",
    group: "Copy",
    label: "Toast message",
    type: "text",
  },
  tooltipText: { default: "Helpful hint!", group: "Copy", label: "Tooltip text", type: "text" },
} as const;

interface PreviewProps {
  tour: boolean;
  speed: number;
  size: "sm" | "default" | "lg";
  paper: string;
  film: boolean;
  lines: boolean;
  toastMessage: string;
  tooltipText: string;
}

const Preview = ({
  tour = controls.tour.default,
  speed = controls.speed.default,
  size = controls.size.default,
  paper = controls.paper.default,
  film = controls.film.default,
  lines = controls.lines.default,
  toastMessage = controls.toastMessage.default,
  tooltipText = controls.tooltipText.default,
}: Partial<PreviewProps>) => (
  <RubberHoseUi
    className="min-h-dvh"
    tour={tour}
    speed={speed}

    size={size}

    paper={paper}

    film={film}

    lines={lines}

    toastMessage={toastMessage || controls.toastMessage.default}

    tooltipText={tooltipText || controls.tooltipText.default}
  />
);

export default Preview;
