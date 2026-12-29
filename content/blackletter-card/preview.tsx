"use client";

import { BlackletterCard } from "./blackletter-card";

export const controls = {
  name: { default: "Oriel Ashlar", group: "Copy", label: "Name", type: "text" },
  role: { default: "Sys_Architect // Guild_Leader", group: "Copy", label: "Role", type: "text" },
  capitals: { default: true, group: "Copy", label: "Capitals", type: "boolean" },
  nib: { default: 15, group: "Pen", label: "Nib width", max: 40, min: 6, step: 1, type: "number" },
  nibAngle: {
    default: 38,
    group: "Pen",
    label: "Nib angle",
    max: 60,
    min: 0,
    step: 1,
    type: "number",
  },
  pace: {
    default: 0.24,
    group: "Pen",
    label: "Seconds per letter",
    max: 0.8,
    min: 0.08,
    step: 0.02,
    type: "number",
  },
  autoPlay: { default: true, group: "Gate", label: "Auto play", type: "boolean" },
  swing: {
    default: 128,
    group: "Gate",
    label: "Swing",
    max: 170,
    min: 95,
    step: 1,
    type: "number",
  },
  bounce: {
    default: 0.22,
    group: "Gate",
    label: "Bounce",
    max: 0.6,
    min: 0,
    step: 0.02,
    type: "number",
  },
  size: {
    default: 620,
    group: "Sheet",
    label: "Height",
    max: 720,
    min: 420,
    step: 10,
    type: "number",
  },
  ruling: {
    default: 0.5,
    group: "Sheet",
    label: "Ruling",
    max: 1,
    min: 0,
    step: 0.05,
    type: "number",
  },
  paper: { default: "#e6dcca", group: "Sheet", label: "Paper", type: "color" },
  ink: { default: "#080808", group: "Sheet", label: "Ink", type: "color" },
  background: { default: "#050505", group: "Sheet", label: "Background", type: "color" },
} as const;

interface PreviewProps {
  name: string;
  role: string;
  capitals: boolean;
  nib: number;
  nibAngle: number;
  pace: number;
  autoPlay: boolean;
  swing: number;
  bounce: number;
  size: number;
  ruling: number;
  paper: string;
  ink: string;
  background: string;
}

const Preview = ({
  name = controls.name.default,
  role = controls.role.default,
  capitals = controls.capitals.default,
  nib = controls.nib.default,
  nibAngle = controls.nibAngle.default,
  pace = controls.pace.default,
  autoPlay = controls.autoPlay.default,
  swing = controls.swing.default,
  bounce = controls.bounce.default,
  size = controls.size.default,
  ruling = controls.ruling.default,
  paper = controls.paper.default,
  ink = controls.ink.default,
  background = controls.background.default,
}: Partial<PreviewProps>) => (
  <main className="flex h-dvh items-center justify-center overflow-hidden" style={{ background }}>
    <BlackletterCard
      key={`${nib}-${nibAngle}-${pace}`}
      name={name}
      role={role}
      capitals={capitals}
      nib={nib}
      nibAngle={nibAngle}
      pace={pace}
      autoPlay={autoPlay}
      swing={swing}
      bounce={bounce}
      size={size}
      ruling={ruling}
      paper={paper}
      ink={ink}
    />
  </main>
);

export default Preview;
