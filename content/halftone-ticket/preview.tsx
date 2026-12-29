"use client";

import { useEffect, useState } from "react";

import { HalftoneTicket } from "./halftone-ticket";

const FONT = "https://fonts.googleapis.com/css2?family=Space+Mono:wght@400;700&display=swap";

export const controls = {
  ink: { default: "#e8e4dc", group: "Print", label: "Ink", type: "color" },
  surface: { default: "#2a2a2a", group: "Print", label: "Paper", type: "color" },
  background: { default: "#121212", group: "Print", label: "Backdrop", type: "color" },
  radius: {
    default: 12,
    group: "Print",
    label: "Corners",
    max: 32,
    min: 0,
    step: 1,
    type: "number",
  },
  rows: {
    default: 60,
    group: "Halftone",
    label: "Dot rows",
    max: 90,
    min: 24,
    step: 2,
    type: "number",
  },
  dotSize: {
    default: 0.42,
    group: "Halftone",
    label: "Dot size",
    max: 0.5,
    min: 0.15,
    step: 0.01,
    type: "number",
  },
  grain: {
    default: 0.08,
    group: "Halftone",
    label: "Pattern scale",
    max: 0.18,
    min: 0.03,
    step: 0.01,
    type: "number",
  },
  density: {
    default: 0,
    group: "Halftone",
    label: "Density",
    max: 0.3,
    min: -0.3,
    step: 0.02,
    type: "number",
  },
  flow: { default: 1, group: "Motion", label: "Flow", max: 4, min: 0, step: 0.1, type: "number" },
  stir: {
    default: 1,
    group: "Motion",
    label: "Pointer stir",
    max: 2,
    min: 0,
    step: 0.1,
    type: "number",
  },
  resistance: {
    default: 150,
    group: "Motion",
    label: "Tear resistance",
    max: 260,
    min: 60,
    step: 10,
    type: "number",
  },
  autoTear: { default: true, group: "Motion", label: "Tear by itself", type: "boolean" },
  title: {
    default: "Symmetry Breaking",
    group: "Copy",
    label: "Event",
    placeholder: "Event name",
    type: "text",
  },
  kicker: {
    default: "Audiovisual",
    group: "Copy",
    label: "Kicker",
    placeholder: "Kind of event",
    type: "text",
  },
} as const;

interface PreviewProps {
  autoTear: boolean;
  background: string;
  density: number;
  dotSize: number;
  flow: number;
  grain: number;
  ink: string;
  kicker: string;
  radius: number;
  resistance: number;
  rows: number;
  stir: number;
  surface: string;
  title: string;
}

const TEAR_AFTER = 4500;
const NEW_STUB_AFTER = 2600;
const IDLE_AFTER = 9000;

const toLines = (title: string) => {
  const words = title.split(" ").filter(Boolean);
  const half = Math.ceil(words.length / 2);

  return [words.slice(0, half).join(" "), words.slice(half).join(" ")].filter(Boolean);
};

const useAutoTear = (enabled: boolean) => {
  const [torn, setTorn] = useState(false);

  useEffect(() => {
    let timer = 0;

    const schedule = (wait: number) => {
      window.clearTimeout(timer);

      if (torn || enabled) {
        timer = window.setTimeout(() => {
          setTorn(!torn);
        }, wait);
      }
    };

    const yieldToUser = () => {
      if (!torn) {
        schedule(IDLE_AFTER);
      }
    };

    schedule(torn ? NEW_STUB_AFTER : TEAR_AFTER);
    window.addEventListener("pointermove", yieldToUser);
    window.addEventListener("pointerdown", yieldToUser);
    window.addEventListener("keydown", yieldToUser);

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("pointermove", yieldToUser);
      window.removeEventListener("pointerdown", yieldToUser);
      window.removeEventListener("keydown", yieldToUser);
    };
  }, [enabled, torn]);

  return { onTornChange: setTorn, torn };
};

const Preview = ({
  autoTear = controls.autoTear.default,
  background = controls.background.default,
  density = controls.density.default,
  dotSize = controls.dotSize.default,
  flow = controls.flow.default,
  grain = controls.grain.default,
  ink = controls.ink.default,
  kicker = controls.kicker.default,
  radius = controls.radius.default,
  resistance = controls.resistance.default,
  rows = controls.rows.default,
  stir = controls.stir.default,
  surface = controls.surface.default,
  title = controls.title.default,
}: Partial<PreviewProps>) => {
  const tour = useAutoTear(autoTear);

  return (
    <main
      className="flex h-dvh items-center justify-center overflow-hidden p-4"
      style={{ background }}
    >
      <link rel="stylesheet" href={FONT} precedence="default" />
      <HalftoneTicket
        density={density}
        dotSize={dotSize}
        flow={flow}
        grain={grain}
        ink={ink}
        kicker={kicker}
        radius={radius}
        resetAfter={0}
        resistance={resistance}
        rows={rows}
        stir={stir}
        surface={surface}
        title={toLines(title)}
        {...tour}
      />
    </main>
  );
};

export default Preview;
