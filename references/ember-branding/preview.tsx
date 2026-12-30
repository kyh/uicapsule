"use client";

import { EmberBranding } from "./ember-branding";
import type { KilnView } from "./ember-branding";
import type { KilnPalette } from "./palettes";

export const controls = {
  palette: {
    default: "ember",
    group: "Fire",
    label: "Flame",
    options: [
      { label: "Ember", value: "ember" },
      { label: "Gas", value: "gas" },
      { label: "Copper", value: "copper" },
      { label: "Rose", value: "rose" },
    ],
    type: "select",
  },
  lit: { default: true, group: "Fire", label: "Lit", type: "boolean" },
  intensity: {
    default: 1,
    group: "Fire",
    label: "Blaze",
    max: 1.25,
    min: 0.7,
    step: 0.05,
    type: "number",
  },
  turbulence: {
    default: 1,
    group: "Fire",
    label: "Folds",
    max: 2,
    min: 0.5,
    step: 0.05,
    type: "number",
  },
  rise: { default: 1, group: "Fire", label: "Climb", max: 3, min: 0, step: 0.1, type: "number" },
  sparks: {
    default: 90,
    group: "Fire",
    label: "Sparks",
    max: 400,
    min: 0,
    step: 10,
    type: "number",
  },
  wind: {
    default: 1,
    group: "Fire",
    label: "Pointer draught",
    max: 2,
    min: 0,
    step: 0.1,
    type: "number",
  },
  pixelRatio: {
    default: 1.25,
    group: "Fire",
    label: "Max pixel ratio",
    max: 2,
    min: 0.5,
    step: 0.25,
    type: "number",
  },
  studio: { default: "Kilnmark", group: "Copy", label: "Studio", type: "text" },
  subtitle: {
    default: "The advantage of heat in identity design",
    group: "Copy",
    label: "Subtitle",
    type: "text",
  },
  view: {
    default: "methodology",
    group: "Demo",
    label: "Panel",
    options: [
      { label: "Archive", value: "archive" },
      { label: "Methodology", value: "methodology" },
      { label: "Transmit", value: "transmit" },
    ],
    type: "select",
  },
  hold: {
    default: 6,
    group: "Demo",
    label: "Mark holds (s)",
    max: 15,
    min: 2,
    step: 0.5,
    type: "number",
  },
  tour: { default: true, group: "Demo", label: "Auto tour", type: "boolean" },
} as const;

interface PreviewProps {
  hold: number;
  intensity: number;
  lit: boolean;
  palette: KilnPalette;
  pixelRatio: number;
  rise: number;
  sparks: number;
  studio: string;
  subtitle: string;
  tour: boolean;
  turbulence: number;
  view: KilnView;
  wind: number;
}

const Preview = ({
  hold = controls.hold.default,
  intensity = controls.intensity.default,
  lit = controls.lit.default,
  palette = controls.palette.default,
  pixelRatio = controls.pixelRatio.default,
  rise = controls.rise.default,
  sparks = controls.sparks.default,
  studio = controls.studio.default,
  subtitle = controls.subtitle.default,
  tour = controls.tour.default,
  turbulence = controls.turbulence.default,
  view = controls.view.default,
  wind = controls.wind.default,
}: Partial<PreviewProps>) => (
  <EmberBranding
    key={`${view}-${lit}`}
    defaultLit={lit}
    defaultView={view}
    hold={hold}
    intensity={intensity}
    maxPixelRatio={pixelRatio}
    palette={palette}
    rise={rise}
    sparks={sparks}
    studio={studio}
    subtitle={subtitle}
    tour={tour}
    turbulence={turbulence}
    wind={wind}
  />
);

export default Preview;
