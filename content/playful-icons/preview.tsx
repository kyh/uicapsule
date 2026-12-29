"use client";

import type { CSSProperties } from "react";
import { useState } from "react";

import type { PlayfulToggleName } from "./playful-icons";
import { PlayfulIcons } from "./playful-icons";

const TOGGLES: readonly PlayfulToggleName[] = ["heart", "sun", "star"];

export const controls = {
  size: {
    default: 148,
    group: "Set",
    label: "Icon size",
    max: 168,
    min: 48,
    step: 2,
    type: "number",
  },
  gap: { default: 100, group: "Set", label: "Gap", max: 120, min: 24, step: 2, type: "number" },
  strokeWidth: {
    default: 1.5,
    group: "Set",
    label: "Pen width",
    max: 2.4,
    min: 0.6,
    step: 0.1,
    type: "number",
  },
  caption: {
    default: "wobble_icons_v1 // 20x20 // 1.5px stroke",
    group: "Set",
    label: "Caption",
    placeholder: "Under the grid",
    type: "text",
  },
  toggles: {
    default: "wave",
    group: "Set",
    label: "Heart, sun, star",
    options: [
      { label: "Flip with the wave", value: "wave" },
      { label: "Start on", value: "on" },
      { label: "Start off", value: "off" },
    ],
    type: "select",
  },
  background: { default: "#e6e5e3", group: "Colour", label: "Paper", type: "color" },
  ink: { default: "#1a1818", group: "Colour", label: "Ink", type: "color" },
  heart: { default: "#ff5a1f", group: "Colour", label: "Heart", type: "color" },
  star: { default: "#e6d825", group: "Colour", label: "Star", type: "color" },
  moon: { default: "#a8d0e6", group: "Colour", label: "Moon", type: "color" },
  bounce: {
    default: 0.66,
    group: "Spring",
    label: "Bounce",
    max: 0.9,
    min: 0,
    step: 0.02,
    type: "number",
  },
  energy: {
    default: 1,
    group: "Spring",
    label: "Energy",
    max: 1.8,
    min: 0.2,
    step: 0.1,
    type: "number",
  },
  speed: {
    default: 1,
    group: "Spring",
    label: "Speed",
    max: 2,
    min: 0.4,
    step: 0.1,
    type: "number",
  },
  waveEvery: {
    default: 3.4,
    group: "Spring",
    label: "Wave every (s, 0 = off)",
    max: 10,
    min: 0,
    step: 0.2,
    type: "number",
  },
} as const;

interface PreviewProps {
  size: number;
  gap: number;
  strokeWidth: number;
  caption: string;
  toggles: "wave" | "on" | "off";
  background: string;
  ink: string;
  heart: string;
  star: string;
  moon: string;
  bounce: number;
  energy: number;
  speed: number;
  waveEvery: number;
}

const Preview = ({
  size = controls.size.default,
  gap = controls.gap.default,
  strokeWidth = controls.strokeWidth.default,
  caption = controls.caption.default,
  toggles = controls.toggles.default,
  background = controls.background.default,
  ink = controls.ink.default,
  heart = controls.heart.default,
  star = controls.star.default,
  moon = controls.moon.default,
  bounce = controls.bounce.default,
  energy = controls.energy.default,
  speed = controls.speed.default,
  waveEvery = controls.waveEvery.default,
}: Partial<PreviewProps>) => {
  const [flipped, setFlipped] = useState<readonly PlayfulToggleName[]>([]);

  const flip = (icon: string) => {
    const toggle = TOGGLES.find((name) => name === icon);

    if (toggle) {
      setFlipped((on) =>
        on.includes(toggle) ? on.filter((name) => name !== toggle) : [...on, toggle],
      );
    }
  };

  const colors: CSSProperties & Record<`--${string}`, string> = {
    "--icon-heart": heart,
    "--icon-moon": moon,
    "--icon-star": star,
    color: ink,
  };

  return (
    <main className="flex h-dvh items-center justify-center p-6" style={{ background }}>
      <PlayfulIcons
        key={toggles}
        bounce={bounce}
        caption={caption}
        className="text-[15px]"
        energy={energy}
        gap={`min(${gap}px, 14vw, 15dvh)`}
        size={`min(${size}px, 30vw, 21dvh)`}
        speed={speed}
        strokeWidth={strokeWidth}
        style={colors}
        waveEvery={waveEvery}
        {...(toggles === "wave"
          ? { onPressedChange: setFlipped, onWave: flip, pressed: flipped }
          : { defaultPressed: toggles === "on" ? TOGGLES : [] })}
      />
    </main>
  );
};

export default Preview;
