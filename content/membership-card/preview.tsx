"use client";

import { useMemo } from "react";
import type { CSSProperties } from "react";

import { MembershipCard } from "./membership-card";

export const controls = {
  name: { default: "Stem+", group: "Plan", label: "Name", type: "text" },
  monthlyPrice: {
    default: 4.99,
    group: "Plan",
    label: "Monthly price",
    max: 99.99,
    min: 0.99,
    step: 0.5,
    type: "number",
  },
  annualPrice: {
    default: 49,
    group: "Plan",
    label: "Annual price",
    max: 1200,
    min: 9,
    step: 1,
    type: "number",
  },
  currency: {
    default: "USD",
    group: "Plan",
    label: "Currency",
    options: [
      { label: "Dollar", value: "USD" },
      { label: "Euro", value: "EUR" },
      { label: "Pound", value: "GBP" },
    ],
    type: "select",
  },
  hue: { default: 0, group: "Foil", label: "Hue", max: 330, min: 0, step: 5, type: "number" },
  spread: {
    default: 360,
    group: "Foil",
    label: "Color spread",
    max: 360,
    min: 30,
    step: 10,
    type: "number",
  },
  shimmer: {
    default: 1,
    group: "Foil",
    label: "Resting shimmer",
    max: 4,
    min: 0,
    step: 0.1,
    type: "number",
  },
  cardColor: { default: "#1c1c1c", group: "Card", label: "Card", type: "color" },
  background: { default: "#000000", group: "Card", label: "Background", type: "color" },
  size: {
    default: 1.32,
    group: "Card",
    label: "Size",
    max: 1.7,
    min: 0.8,
    step: 0.02,
    type: "number",
  },
  tilt: { default: 5, group: "Card", label: "Tilt", max: 16, min: 0, step: 1, type: "number" },
  bounce: {
    default: 0.25,
    group: "Motion",
    label: "Bounce",
    max: 0.7,
    min: 0,
    step: 0.05,
    type: "number",
  },
  processingTime: {
    default: 1.6,
    group: "Motion",
    label: "Processing (s)",
    max: 5,
    min: 0.4,
    step: 0.2,
    type: "number",
  },
  autoPlay: { default: true, group: "Motion", label: "Auto-play", type: "boolean" },
} as const;

interface PreviewProps {
  annualPrice: number;
  autoPlay: boolean;
  background: string;
  bounce: number;
  cardColor: string;
  currency: (typeof controls.currency.options)[number]["value"];
  hue: number;
  monthlyPrice: number;
  name: string;
  processingTime: number;
  shimmer: number;
  size: number;
  spread: number;
  tilt: number;
}

interface SurfaceStyle extends CSSProperties {
  "--membership-card-surface": string;
}

const describeSaving = (monthly: number, annual: number) => {
  const saving = Math.round((1 - annual / (monthly * 12)) * 100);

  return saving > 0 ? `Save ${saving}% with annual billing` : "Switch plans at any time";
};

const Preview = ({
  annualPrice = controls.annualPrice.default,
  autoPlay = controls.autoPlay.default,
  background = controls.background.default,
  bounce = controls.bounce.default,
  cardColor = controls.cardColor.default,
  currency = controls.currency.default,
  hue = controls.hue.default,
  monthlyPrice = controls.monthlyPrice.default,
  name = controls.name.default,
  processingTime = controls.processingTime.default,
  shimmer = controls.shimmer.default,
  size = controls.size.default,
  spread = controls.spread.default,
  tilt = controls.tilt.default,
}: Partial<PreviewProps>) => {
  const plans = useMemo(
    () => [
      { id: "monthly", label: "Monthly", period: "mo", price: monthlyPrice },
      { id: "annual", label: "Annual", period: "yr", price: annualPrice },
    ],
    [annualPrice, monthlyPrice],
  );

  const surface: SurfaceStyle = { "--membership-card-surface": cardColor };

  return (
    <main
      className="flex h-dvh items-center justify-center overflow-hidden"
      style={{ backgroundColor: background }}
    >
      <MembershipCard
        autoPlay={autoPlay}
        bounce={bounce}
        currency={currency}
        hue={hue}
        name={name}
        note={describeSaving(monthlyPrice, annualPrice)}
        plans={plans}
        processingTime={processingTime}
        shimmer={shimmer}
        size={size}
        spread={spread}
        style={surface}
        tilt={tilt}
      />
    </main>
  );
};

export default Preview;
