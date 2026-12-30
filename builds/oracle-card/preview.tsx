"use client";

import { OracleCard } from "./oracle-card";

export const controls = {
  firstCard: {
    default: "0",
    group: "Deck",
    label: "First card",
    options: [
      { label: "The Architect", value: "0" },
      { label: "The Tide", value: "1" },
      { label: "The Labyrinth", value: "2" },
      { label: "The Garden", value: "3" },
      { label: "The Signal", value: "4" },
      { label: "The Astronomer", value: "5" },
    ],
    type: "select",
  },
  size: {
    default: 600,
    group: "Deck",
    label: "Height",
    max: 720,
    min: 360,
    step: 10,
    type: "number",
  },
  pile: { default: 4, group: "Deck", label: "Pile", max: 8, min: 1, step: 1, type: "number" },
  rays: { default: 16, group: "Woodcut", label: "Rays", max: 32, min: 8, step: 4, type: "number" },
  roughness: {
    default: 1,
    group: "Woodcut",
    label: "Roughness",
    max: 3,
    min: 0,
    step: 0.1,
    type: "number",
  },
  drawTime: {
    default: 1.8,
    group: "Woodcut",
    label: "Drawing time (s)",
    max: 5,
    min: 0.4,
    step: 0.1,
    type: "number",
  },
  autoDraw: {
    default: 4,
    group: "Motion",
    label: "Auto draw (s)",
    max: 10,
    min: 0,
    step: 0.5,
    type: "number",
  },
  flipTime: {
    default: 0.7,
    group: "Motion",
    label: "Flip time (s)",
    max: 1.6,
    min: 0.3,
    step: 0.05,
    type: "number",
  },
  bounce: {
    default: 0.28,
    group: "Motion",
    label: "Bounce",
    max: 0.7,
    min: 0,
    step: 0.02,
    type: "number",
  },
  tilt: { default: 8, group: "Motion", label: "Tilt", max: 24, min: 0, step: 1, type: "number" },
  paper: { default: "#e8dcca", group: "Color", label: "Paper", type: "color" },
  ink: { default: "#1a1512", group: "Color", label: "Ink", type: "color" },
  leaf: { default: "#cfb53b", group: "Color", label: "Eye", type: "color" },
  background: { default: "#0f0c0a", group: "Color", label: "Background", type: "color" },
} as const;

interface PreviewProps {
  firstCard: (typeof controls.firstCard.options)[number]["value"];
  size: number;
  pile: number;
  rays: number;
  roughness: number;
  drawTime: number;
  autoDraw: number;
  flipTime: number;
  bounce: number;
  tilt: number;
  paper: string;
  ink: string;
  leaf: string;
  background: string;
}

const Preview = ({
  firstCard = controls.firstCard.default,
  background = controls.background.default,
  size = controls.size.default,
  pile = controls.pile.default,
  rays = controls.rays.default,
  roughness = controls.roughness.default,
  drawTime = controls.drawTime.default,
  autoDraw = controls.autoDraw.default,
  flipTime = controls.flipTime.default,
  bounce = controls.bounce.default,
  tilt = controls.tilt.default,
  paper = controls.paper.default,
  ink = controls.ink.default,
  leaf = controls.leaf.default,
}: Partial<PreviewProps>) => (
  <main className="flex h-dvh items-center justify-center overflow-hidden" style={{ background }}>
    <OracleCard
      key={firstCard}
      defaultIndex={Number(firstCard)}
      size={size}
      pile={pile}
      rays={rays}
      roughness={roughness}
      drawTime={drawTime}
      autoDraw={autoDraw}
      flipTime={flipTime}
      bounce={bounce}
      tilt={tilt}
      paper={paper}
      ink={ink}
      leaf={leaf}
    />
  </main>
);

export default Preview;
