"use client";

import { useRef } from "react";
import { useReducedMotion } from "motion/react";

import { InsightCard } from "./insight-card";
import type { InsightCardActions } from "./insight-card";
import { CHARACTER, HANDOFF, RETENTION } from "./samples";
import { useTour } from "./use-tour";

export const controls = {
  sample: {
    default: "character",
    label: "Insight",
    options: [
      { label: "Character", value: "character" },
      { label: "Retention", value: "retention" },
      { label: "Handoff", value: "handoff" },
    ],
    type: "select",
  },
  label: { default: "Insight", label: "Label", type: "text" },
  size: { default: 460, label: "Width", max: 520, min: 280, step: 10, type: "number" },
  hue: { default: 300, label: "Hue", max: 360, min: 0, step: 1, type: "number" },
  light: { default: 0.8, label: "Reading light", max: 1, min: 0, step: 0.05, type: "number" },
  readTime: { default: 4.5, label: "Read (s)", max: 12, min: 1.5, step: 0.5, type: "number" },
  claimTime: {
    default: 1.9,
    label: "Claim hold (s)",
    max: 5,
    min: 0.8,
    step: 0.1,
    type: "number",
  },
  autoplay: { default: true, label: "Autoplay", type: "boolean" },
} as const;

interface PreviewProps {
  sample: (typeof controls.sample.options)[number]["value"];
  label: string;
  size: number;
  hue: number;
  light: number;
  readTime: number;
  claimTime: number;
  autoplay: boolean;
}

const SAMPLES = { character: CHARACTER, handoff: HANDOFF, retention: RETENTION };

const Preview = ({
  sample = controls.sample.default,
  label = controls.label.default,
  size = controls.size.default,
  hue = controls.hue.default,
  light = controls.light.default,
  readTime = controls.readTime.default,
  claimTime = controls.claimTime.default,
  autoplay = controls.autoplay.default,
}: Partial<PreviewProps>) => {
  const reduced = useReducedMotion() ?? false;
  const isTouring = autoplay && !reduced;
  const actionsRef = useRef<InsightCardActions>(null);
  const { claims, headline, summary } = SAMPLES[sample];

  const show = (claim: number | null, wait: number) => ({
    run: () => {
      actionsRef.current?.show(claim);
    },
    wait,
  });

  const steps = [
    {
      run: () => {
        actionsRef.current?.read();
      },
      wait: 500,
    },
    ...claims.map((_, index) =>
      show(index, index === 0 ? readTime * 1000 + 1300 : claimTime * 1000),
    ),
    show(null, claimTime * 1000),
    {
      run: () => {
        actionsRef.current?.sleep();
      },
      wait: 1600,
    },
  ];

  const tour = useTour({
    enabled: isTouring,
    isHeld: () => actionsRef.current?.isInspecting() ?? false,
    onYield: () => {
      actionsRef.current?.show(null);
      actionsRef.current?.wake();
    },
    resetKey: sample,
    steps,
  });

  return (
    <main
      className="flex h-dvh items-center justify-center overflow-clip"
      style={{ background: `hsl(${hue}, 27%, 8%)` }}
      {...tour}
    >
      <InsightCard
        key={`${sample}-${isTouring}`}
        actionsRef={actionsRef}
        claims={claims}
        defaultPhase={isTouring ? "asleep" : "read"}
        headline={headline}
        hue={hue}
        label={label}
        light={light}
        readTime={readTime}
        size={size}
        style={{ boxShadow: "0 1.5em 4em rgba(0, 0, 0, 0.32)" }}
        summary={summary}
      />
    </main>
  );
};

export default Preview;
