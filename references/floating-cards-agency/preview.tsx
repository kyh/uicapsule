"use client";

import type { CardPalette } from "./floating-cards-agency";
import { AGENCY_COPY, FloatingCardsAgency } from "./floating-cards-agency";

export const controls = {
  autoToss: { default: true, group: "Physics", label: "Tosses by itself", type: "boolean" },
  tossEvery: {
    default: 3.4,
    group: "Physics",
    label: "Toss every (s)",
    max: 8,
    min: 1.5,
    step: 0.1,
    type: "number",
  },
  bounce: {
    default: 0.45,
    group: "Physics",
    label: "Bounce",
    max: 0.95,
    min: 0,
    step: 0.05,
    type: "number",
  },
  weight: {
    default: 1,
    group: "Physics",
    label: "Weight",
    max: 2.5,
    min: 0.4,
    step: 0.1,
    type: "number",
  },
  drift: {
    default: 1,
    group: "Physics",
    label: "Pull home",
    max: 3,
    min: 0.15,
    step: 0.05,
    type: "number",
  },
  float: {
    default: 5,
    group: "Physics",
    label: "Idle sway (px)",
    max: 24,
    min: 0,
    step: 1,
    type: "number",
  },
  parallax: {
    default: 1,
    group: "Physics",
    label: "Pointer lean",
    max: 3,
    min: 0,
    step: 0.1,
    type: "number",
  },
  palette: {
    default: "pastel",
    group: "Look",
    label: "Cards",
    options: [
      { label: "Pastel", value: "pastel" },
      { label: "Sorbet", value: "sorbet" },
      { label: "Paper", value: "paper" },
    ],
    type: "select",
  },
  corner: {
    default: 32,
    group: "Look",
    label: "Corners (px)",
    max: 56,
    min: 4,
    step: 2,
    type: "number",
  },
  tilt: { default: 1, group: "Look", label: "Tilt", max: 4, min: 0, step: 0.25, type: "number" },
  dots: { default: 4, group: "Look", label: "Dots", max: 16, min: 0, step: 1, type: "number" },
  background: { default: "#ffffff", group: "Look", label: "Page", type: "color" },
  headline: { default: AGENCY_COPY.headline, group: "Copy", label: "Headline", type: "text" },
  placeholder: {
    default: AGENCY_COPY.placeholder,
    group: "Copy",
    label: "Example goal",
    type: "text",
  },
  cta: { default: AGENCY_COPY.cta, group: "Copy", label: "Button", type: "text" },
} as const;

interface PreviewProps {
  autoToss: boolean;
  background: string;
  bounce: number;
  corner: number;
  cta: string;
  dots: number;
  drift: number;
  float: number;
  headline: string;
  palette: CardPalette;
  parallax: number;
  placeholder: string;
  tilt: number;
  tossEvery: number;
  weight: number;
}

const Preview = ({
  autoToss = controls.autoToss.default,
  background = controls.background.default,
  bounce = controls.bounce.default,
  corner = controls.corner.default,
  cta = controls.cta.default,
  dots = controls.dots.default,
  drift = controls.drift.default,
  float = controls.float.default,
  headline = controls.headline.default,
  palette = controls.palette.default,
  parallax = controls.parallax.default,
  placeholder = controls.placeholder.default,
  tilt = controls.tilt.default,
  tossEvery = controls.tossEvery.default,
  weight = controls.weight.default,
}: Partial<PreviewProps>) => (
  <FloatingCardsAgency
    background={background}
    copy={{ ...AGENCY_COPY, cta, headline, placeholder }}
    corner={corner}
    dots={dots}
    palette={palette}
    physics={{ autoToss, bounce, drift, float, parallax, tossEvery, weight }}
    tilt={tilt}
  />
);

export default Preview;
