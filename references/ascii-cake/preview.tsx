"use client";

import { AsciiCake } from "./ascii-cake";
import type { PaperStock } from "./ascii-cake";

export const controls = {
  name: { default: "Maya", group: "Cake", placeholder: "Name in the icing", type: "text" },
  message: {
    default: "Happy birthday",
    group: "Cake",
    placeholder: "Under the cake",
    type: "text",
  },
  candles: { default: 3, group: "Cake", max: 10, min: 1, type: "stepper" },
  width: {
    default: 110,
    group: "Cake",
    label: "Cake width",
    max: 120,
    min: 60,
    step: 2,
    type: "number",
  },
  stock: {
    default: "plain",
    group: "Paper",
    options: [
      { label: "Plain", value: "plain" },
      { label: "Green bar", value: "green-bar" },
    ],
    type: "select",
  },
  ink: { default: "#000000", group: "Paper", type: "color" },
  flame: { default: "#000000", group: "Paper", label: "Flame ribbon", type: "color" },
  paper: { default: "#ffffff", group: "Paper", type: "color" },
  desk: { default: "#ededeb", group: "Paper", label: "Desk", type: "color" },
  print: { default: 0, group: "Printer", label: "Print again", type: "action" },
  speed: {
    default: 1500,
    group: "Printer",
    label: "Characters per second",
    max: 6000,
    min: 300,
    step: 100,
    type: "number",
  },
  resistance: {
    default: 1,
    group: "Printer",
    label: "Breath needed",
    max: 2.5,
    min: 0.3,
    step: 0.1,
    type: "number",
  },
  autoBlow: {
    default: 4,
    group: "Printer",
    label: "Draught after (s)",
    max: 12,
    min: 0,
    step: 0.5,
    type: "number",
  },
} as const;

interface PreviewProps {
  autoBlow: number;
  desk: string;
  candles: number;
  flame: string;
  ink: string;
  message: string;
  name: string;
  paper: string;
  print: number;
  resistance: number;
  speed: number;
  stock: PaperStock;
  width: number;
}

const Preview = ({
  autoBlow = controls.autoBlow.default,
  desk = controls.desk.default,
  candles = controls.candles.default,
  flame = controls.flame.default,
  ink = controls.ink.default,
  message = controls.message.default,
  name = controls.name.default,
  paper = controls.paper.default,
  print = controls.print.default,
  resistance = controls.resistance.default,
  speed = controls.speed.default,
  stock = controls.stock.default,
  width = controls.width.default,
}: Partial<PreviewProps>) => (
  <main className="flex h-dvh items-center justify-center">
    <AsciiCake
      key={print}
      autoBlow={autoBlow}
      candles={candles}
      desk={desk}
      flame={flame}
      ink={ink}
      message={message}
      name={name}
      paper={paper}
      resistance={resistance}
      speed={speed}
      stock={stock}
      width={width}
    />
  </main>
);

export default Preview;
