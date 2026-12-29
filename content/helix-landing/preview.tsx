"use client";

import { HelixLanding } from "./helix-landing";
import type { HelixView } from "./helix-landing";

export const controls = {
  speed: {
    default: 0.5,
    group: "Helix",
    label: "Spin",
    max: 3,
    min: -3,
    step: 0.1,
    type: "number",
  },
  twist: {
    default: 0.05,
    group: "Helix",
    label: "Twist",
    max: 0.2,
    min: 0.02,
    step: 0.01,
    type: "number",
  },
  radius: {
    default: 150,
    group: "Helix",
    label: "Radius",
    max: 240,
    min: 80,
    step: 5,
    type: "number",
  },
  spacing: {
    default: 15,
    group: "Helix",
    label: "Pair spacing",
    max: 30,
    min: 11,
    step: 1,
    type: "number",
  },
  letterSize: {
    default: 12,
    group: "Helix",
    label: "Letter size",
    max: 20,
    min: 8,
    step: 1,
    type: "number",
  },
  backFade: {
    default: 0.3,
    group: "Helix",
    label: "Far strand",
    max: 1,
    min: 0.1,
    step: 0.05,
    type: "number",
  },
  sequence: {
    default: "ATCG",
    group: "Editing",
    label: "Sequence",
    placeholder: "A, C, G and T, repeated",
    type: "text",
  },
  reach: {
    default: 12,
    group: "Editing",
    label: "Mutation reach",
    max: 40,
    min: 0,
    step: 1,
    type: "number",
  },
  autoPlay: { default: true, group: "Editing", label: "Edits by itself", type: "boolean" },
  editEvery: {
    default: 4,
    group: "Editing",
    label: "Edit every (s)",
    max: 10,
    min: 3,
    step: 0.5,
    type: "number",
  },
  view: {
    default: "landing",
    group: "Page",
    label: "View",
    options: [
      { label: "Landing", value: "landing" },
      { label: "Lab", value: "lab" },
    ],
    type: "select",
  },
  headline: {
    default: "Rewriting / the / architecture / of life",
    group: "Page",
    label: "Headline",
    placeholder: "Use / for a new line",
    type: "text",
  },
  ink: { default: "#000000", group: "Page", label: "Ink", type: "color" },
  paper: { default: "#ffffff", group: "Page", label: "Paper", type: "color" },
} as const;

interface PreviewProps {
  autoPlay: boolean;
  backFade: number;
  editEvery: number;
  headline: string;
  ink: string;
  letterSize: number;
  paper: string;
  radius: number;
  reach: number;
  sequence: string;
  spacing: number;
  speed: number;
  twist: number;
  view: HelixView;
}

const Preview = ({
  autoPlay = controls.autoPlay.default,
  backFade = controls.backFade.default,
  editEvery = controls.editEvery.default,
  headline = controls.headline.default,
  ink = controls.ink.default,
  letterSize = controls.letterSize.default,
  paper = controls.paper.default,
  radius = controls.radius.default,
  reach = controls.reach.default,
  sequence = controls.sequence.default,
  spacing = controls.spacing.default,
  speed = controls.speed.default,
  twist = controls.twist.default,
  view = controls.view.default,
}: Partial<PreviewProps>) => (
  <HelixLanding
    key={view}
    headline={headline}
    ink={ink}
    paper={paper}
    view={view}
    helix={{
      autoPlay,
      backFade,
      editEvery,
      letterSize,
      radius,
      reach,
      sequence,
      spacing,
      speed,
      twist,
    }}
  />
);

export default Preview;
