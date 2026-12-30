"use client";

import { WireframeZiggurats } from "./wireframe-ziggurats";

export const controls = {
  columns: { default: 3, group: "Field", max: 5, min: 1, type: "stepper" },
  rows: { default: 2, group: "Field", max: 4, min: 1, type: "stepper" },
  size: { default: 1, group: "Field", max: 1.25, min: 0.6, step: 0.05, type: "number" },
  seed: { default: 7, group: "Field", max: 99, min: 1, type: "seed" },
  steps: { default: 6, group: "Relief", max: 10, min: 2, type: "stepper" },
  relief: { default: 1, group: "Relief", max: 1.8, min: 0.3, step: 0.05, type: "number" },
  rise: {
    default: 3.2,
    group: "Relief",
    label: "Tower height",
    max: 5,
    min: 1.5,
    step: 0.1,
    type: "number",
  },
  hidden: { default: true, group: "Relief", label: "Hide lines behind", type: "boolean" },
  gap: { default: 2.5, group: "Threads", max: 8, min: 2, step: 0.25, type: "number" },
  weight: { default: 0.6, group: "Threads", max: 0.8, min: 0.15, step: 0.05, type: "number" },
  weave: { default: 0.3, group: "Threads", max: 1, min: 0, step: 0.05, type: "number" },
  ink: { default: "#ffffff", group: "Threads", type: "color" },
  background: { default: "#000000", group: "Threads", type: "color" },
  ripple: { default: 0.5, group: "Motion", max: 1.5, min: 0, step: 0.05, type: "number" },
  sway: { default: 1, group: "Motion", label: "Lag", max: 2, min: 0, step: 0.05, type: "number" },
  drift: { default: true, group: "Motion", label: "Turn on its own", type: "boolean" },
} as const;

interface PreviewProps {
  background: string;
  columns: number;
  drift: boolean;
  gap: number;
  hidden: boolean;
  ink: string;
  relief: number;
  ripple: number;
  rise: number;
  rows: number;
  seed: number;
  size: number;
  steps: number;
  sway: number;
  weave: number;
  weight: number;
}

const Preview = ({
  background = controls.background.default,
  columns = controls.columns.default,
  drift = controls.drift.default,
  gap = controls.gap.default,
  hidden = controls.hidden.default,
  ink = controls.ink.default,
  relief = controls.relief.default,
  ripple = controls.ripple.default,
  rise = controls.rise.default,
  rows = controls.rows.default,
  seed = controls.seed.default,
  size = controls.size.default,
  steps = controls.steps.default,
  sway = controls.sway.default,
  weave = controls.weave.default,
  weight = controls.weight.default,
}: Partial<PreviewProps>) => (
  <main className="flex h-dvh items-center justify-center" style={{ background }}>
    <WireframeZiggurats
      background={background}
      columns={columns}
      drift={drift}
      gap={gap}
      hidden={hidden}
      ink={ink}
      relief={relief}
      ripple={ripple}
      rise={rise}
      rows={rows}
      seed={seed}
      size={size}
      steps={steps}
      sway={sway}
      weave={weave}
      weight={weight}
    />
  </main>
);

export default Preview;
