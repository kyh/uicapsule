"use client";

import { useMemo } from "react";

import { DEFAULT_STATIONS, EyeTuner } from "./eye-tuner";

export const controls = {
  start: {
    default: 91.2,
    group: "Dial",
    label: "Start at (MHz)",
    max: 108,
    min: 80,
    step: 0.1,
    type: "number",
  },
  capture: {
    default: 2.4,
    group: "Dial",
    label: "Station width",
    max: 2.8,
    min: 0.8,
    step: 0.1,
    type: "number",
  },
  word: {
    default: "ラジオ",
    group: "Dial",
    label: "Word at 94.0",
    placeholder: "Up to four kana",
    type: "text",
  },
  dilation: {
    default: 1,
    group: "Eye",
    label: "Dilation",
    max: 1.4,
    min: 0,
    step: 0.05,
    type: "number",
  },
  blink: { default: true, group: "Eye", label: "Blink", type: "boolean" },
  glyphs: {
    default: 7,
    group: "Static",
    label: "Loose kana",
    max: 10,
    min: 4,
    step: 1,
    type: "number",
  },
  drift: { default: 1, group: "Static", label: "Drift", max: 3, min: 0, step: 0.1, type: "number" },
  wave: {
    default: 9,
    group: "Static",
    label: "Sound in the arch",
    max: 15,
    min: 0,
    step: 0.5,
    type: "number",
  },
  blue: { default: "#007ac2", group: "Print", label: "Line ink", type: "color" },
  red: { default: "#cf4e26", group: "Print", label: "Second ink", type: "color" },
  paper: { default: "#e4e2d6", group: "Print", label: "Paper", type: "color" },
  grain: {
    default: 0.5,
    group: "Print",
    label: "Paper grain",
    max: 1,
    min: 0,
    step: 0.05,
    type: "number",
  },
  autoPlay: { default: true, group: "Demo", label: "Scan on its own", type: "boolean" },
  dwell: {
    default: 1.7,
    group: "Demo",
    label: "Rest on a station (s)",
    max: 4,
    min: 0.6,
    step: 0.1,
    type: "number",
  },
} as const;

interface PreviewProps {
  autoPlay: boolean;
  blink: boolean;
  blue: string;
  capture: number;
  dilation: number;
  drift: number;
  dwell: number;
  glyphs: number;
  grain: number;
  paper: string;
  red: string;
  start: number;
  wave: number;
  word: string;
}

const Preview = ({
  autoPlay = controls.autoPlay.default,
  blink = controls.blink.default,
  blue = controls.blue.default,
  capture = controls.capture.default,
  dilation = controls.dilation.default,
  drift = controls.drift.default,
  dwell = controls.dwell.default,
  glyphs = controls.glyphs.default,
  grain = controls.grain.default,
  paper = controls.paper.default,
  red = controls.red.default,
  start = controls.start.default,
  wave = controls.wave.default,
  word = controls.word.default,
}: Partial<PreviewProps>) => {
  const stations = useMemo(
    () =>
      DEFAULT_STATIONS.map((station) =>
        station.frequency === 94 && word !== controls.word.default
          ? {
              frequency: 94,
              gloss: "yours",
              reading: "94.0",
              word: /^.{1,4}/u.exec(word)?.[0] ?? "",
            }
          : station,
      ),
    [word],
  );

  return (
    <main className="flex h-dvh items-center justify-center overflow-hidden">
      <EyeTuner
        key={`${String(start)}:${String(autoPlay)}`}
        autoPlay={autoPlay}
        blink={blink}
        blue={blue}
        capture={capture}
        defaultValue={start}
        dilation={dilation}
        drift={drift}
        dwell={dwell}
        glyphs={glyphs}
        grain={grain}
        paper={paper}
        red={red}
        stations={stations}
        wave={wave}
      />
    </main>
  );
};

export default Preview;
