"use client";

import { useEffect, useRef } from "react";
import { useReducedMotion } from "motion/react";

import { DuskScene } from "./dusk-scene";
import { GlassSearch } from "./glass-search";
import type { GlassSearchActions } from "./glass-search";

export const controls = {
  refraction: {
    default: 40,
    group: "Glass",
    label: "Refraction (px)",
    max: 80,
    min: 0,
    step: 1,
    type: "number",
  },
  bezel: {
    default: 0.7,
    group: "Glass",
    label: "Bezel",
    max: 1,
    min: 0.1,
    step: 0.05,
    type: "number",
  },
  dispersion: {
    default: 0.3,
    group: "Glass",
    label: "Dispersion",
    max: 1,
    min: 0,
    step: 0.05,
    type: "number",
  },
  frost: {
    default: 3,
    group: "Glass",
    label: "Frost (px)",
    max: 14,
    min: 0,
    step: 0.5,
    type: "number",
  },
  tint: { default: "#1a222e", group: "Glass", label: "Tint", type: "color" },
  glowColor: { default: "#8cbeff", group: "Glass", label: "Glow", type: "color" },
  bounce: {
    default: 0.32,
    group: "Motion",
    label: "Bounce",
    max: 0.6,
    min: 0,
    step: 0.02,
    type: "number",
  },
  duration: {
    default: 0.5,
    group: "Motion",
    label: "Stretch (s)",
    max: 1.6,
    min: 0.2,
    step: 0.05,
    type: "number",
  },
  size: {
    default: 84,
    group: "Search",
    label: "Pill height",
    max: 96,
    min: 48,
    step: 2,
    type: "number",
  },
  limit: {
    default: 5,
    group: "Search",
    label: "Results",
    max: 6,
    min: 1,
    step: 1,
    type: "number",
  },
  placeholder: {
    default: "Search commands, files...",
    group: "Search",
    label: "Placeholder",
    type: "text",
  },
  skyTop: { default: "#1a222e", group: "Stage", label: "Sky, top", type: "color" },
  skyBottom: { default: "#546b84", group: "Stage", label: "Sky, bottom", type: "color" },
  autoplay: { default: true, group: "Stage", label: "Autoplay", type: "boolean" },
} as const;

interface PreviewProps {
  autoplay: boolean;
  bezel: number;
  bounce: number;
  dispersion: number;
  duration: number;
  frost: number;
  glowColor: string;
  limit: number;
  placeholder: string;
  refraction: number;
  size: number;
  skyBottom: string;
  skyTop: string;
  tint: string;
}

interface TourStep {
  afterMs: number;
  run: (actions: GlassSearchActions) => void;
}

const TYPED = "night";

const typing = (text: string, afterMs: number) =>
  Array.from(text, (_, index) => ({
    afterMs: index === 0 ? afterMs : 130,
    run: ({ type }: GlassSearchActions) => {
      type(text.slice(0, index + 1));
    },
  }));

const pointAt = (index: number, afterMs: number) => ({
  afterMs,
  run: ({ highlight }: GlassSearchActions) => {
    highlight(index);
  },
});

const TOUR: TourStep[] = [
  {
    afterMs: 1300,
    run: ({ open }) => {
      open();
    },
  },
  pointAt(1, 1500),
  pointAt(2, 380),
  pointAt(3, 380),
  ...typing(TYPED, 900),
  pointAt(1, 1100),
  {
    afterMs: 900,
    run: ({ type }) => {
      type("");
    },
  },
  {
    afterMs: 1300,
    run: ({ close }) => {
      close();
    },
  },
];

const IDLE = 6000;
const TOP = 0.2;

const Preview = ({
  autoplay = controls.autoplay.default,
  bezel = controls.bezel.default,
  bounce = controls.bounce.default,
  dispersion = controls.dispersion.default,
  duration = controls.duration.default,
  frost = controls.frost.default,
  glowColor = controls.glowColor.default,
  limit = controls.limit.default,
  placeholder = controls.placeholder.default,
  refraction = controls.refraction.default,
  size = controls.size.default,
  skyBottom = controls.skyBottom.default,
  skyTop = controls.skyTop.default,
  tint = controls.tint.default,
}: Partial<PreviewProps>) => {
  const reduced = useReducedMotion() ?? false;
  const actionsRef = useRef<GlassSearchActions>(null);
  const stageRef = useRef<HTMLElement>(null);
  const touchedRef = useRef(Number.NEGATIVE_INFINITY);

  useEffect(() => {
    if (!autoplay || reduced) {
      return () => null;
    }

    let frame = 0;
    let step = 0;
    let readyAt = performance.now();

    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);

      const held = stageRef.current?.contains(document.activeElement) === true;

      if (held || now - touchedRef.current < IDLE) {
        step = 0;
        readyAt = now;

        return;
      }

      const next = TOUR[step];

      if (next && actionsRef.current && now - readyAt >= next.afterMs) {
        next.run(actionsRef.current);
        step = (step + 1) % TOUR.length;
        readyAt = now;
      }
    };

    frame = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(frame);
    };
  }, [autoplay, reduced]);

  const handleTouch = () => {
    touchedRef.current = performance.now();
  };

  return (
    <main
      ref={stageRef}
      className="relative flex h-dvh justify-center overflow-hidden px-4"
      onKeyDownCapture={handleTouch}
      onPointerDownCapture={handleTouch}
    >
      <DuskScene
        bottom={skyBottom}
        crossing={reduced ? 0 : 26}
        line={`calc(${TOP * 100}dvh + min(${size}px, (100vw - 32px) / 6.4) * 0.48)`}
        top={skyTop}
      />
      <div
        className="relative w-full"
        style={{ marginTop: `${TOP * 100}dvh`, maxWidth: size * 8.1 }}
      >
        <GlassSearch
          actionsRef={actionsRef}
          bezel={bezel}
          bounce={bounce}
          dispersion={dispersion}
          duration={duration}
          frost={frost}
          glowColor={glowColor}
          limit={limit}
          placeholder={placeholder}
          refraction={refraction}
          size={size}
          tint={tint}
        />
      </div>
    </main>
  );
};

export default Preview;
