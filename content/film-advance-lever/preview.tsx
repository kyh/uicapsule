"use client";

import { useEffect, useState } from "react";

import { FilmAdvanceLever } from "./film-advance-lever";

export const controls = {
  variant: {
    default: "ratchet",
    label: "Variant",
    options: [
      { label: "Ratchet", value: "ratchet" },
      { label: "Multi-stroke", value: "multi-stroke" },
      { label: "Wind-on", value: "wind-on" },
      { label: "Snap-through", value: "snap-through" },
    ],
    type: "select",
  },
  frames: { default: 6, label: "Frames on roll", max: 24, min: 3, step: 1, type: "number" },
  strokeAngle: {
    default: 140,
    label: "Stroke angle",
    max: 160,
    min: 90,
    step: 5,
    type: "number",
  },
  detents: { default: 12, label: "Detents", max: 24, min: 4, step: 1, type: "number" },
  finish: { default: "chrome", label: "Finish", options: ["chrome", "black"], type: "select" },
  demo: { default: true, label: "Ghost-thumb tour", type: "boolean" },
  background: { default: "#16130f", label: "Background", type: "color" },
} as const;

interface PreviewProps {
  background: string;
  demo: boolean;
  detents: number;
  finish: (typeof controls.finish.options)[number];
  frames: number;
  strokeAngle: number;
  variant: (typeof controls.variant.options)[number]["value"];
}

const STAGE = { h: 512, w: 640 };

const useFitScale = () => {
  const [scale, setScale] = useState(1);
  useEffect(() => {
    const fit = () => {
      setScale(
        Math.min(1.35, (window.innerWidth - 40) / STAGE.w, (window.innerHeight - 40) / STAGE.h),
      );
    };

    fit();
    window.addEventListener("resize", fit);

    return () => {
      window.removeEventListener("resize", fit);
    };
  }, []);

  return scale;
};

const Preview = ({
  background = controls.background.default,
  demo = controls.demo.default,
  detents = controls.detents.default,
  finish = controls.finish.default,
  frames = controls.frames.default,
  strokeAngle = controls.strokeAngle.default,
  variant = controls.variant.default,
}: Partial<PreviewProps>) => {
  const scale = useFitScale();

  return (
    <main
      className="flex h-dvh items-center justify-center overflow-hidden"
      style={{
        background: `radial-gradient(ellipse 70% 65% at 50% 45%, color-mix(in srgb, ${background} 55%, #4a4038) 0%, ${background} 70%)`,
      }}
    >
      <div className="shrink-0" style={{ height: STAGE.h, scale, width: STAGE.w }}>
        <FilmAdvanceLever
          key={`${variant}-${frames}-${strokeAngle}-${detents}-${demo}`}
          variant={variant}
          frames={frames}
          strokeAngle={strokeAngle}
          detents={detents}
          finish={finish}
          demo={demo}
        />
      </div>
    </main>
  );
};

export default Preview;
