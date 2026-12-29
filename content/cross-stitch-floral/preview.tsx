"use client";

import type { StitchMethod } from "./cross-stitch-floral";
import { CrossStitchFloral, FLORAL_PATTERN } from "./cross-stitch-floral";

const DYE_LOTS = {
  botanica: {},
  delft: {
    a: "#b9cbe0",
    b: "#7d9dc4",
    c: "#466fa3",
    d: "#22406f",
    e: "#1f3a5f",
    f: "#3f6590",
    g: "#6f94ba",
    h: "#a9c3dc",
    j: "#8fb0cf",
    k: "#54789f",
    m: "#4d709a",
    n: "#1b3154",
    v: "#c3cdd8",
    w: "#dbe3ea",
  },
  marigold: {
    a: "#f3cf86",
    b: "#e7a43f",
    c: "#cc7322",
    d: "#7d3a14",
    e: "#33402a",
    f: "#5f6d3a",
    g: "#8c9b56",
    h: "#bdc58a",
    j: "#a76bb0",
    k: "#6f3f7d",
    m: "#a3583a",
    n: "#4f2618",
  },
} as const;

type DyeLot = keyof typeof DYE_LOTS;

const dye = (lot: DyeLot) => {
  const colors: Readonly<Record<string, string>> = DYE_LOTS[lot];

  return {
    ...FLORAL_PATTERN,
    threads: Object.fromEntries(
      Object.entries(FLORAL_PATTERN.threads).map(([key, thread]) => [
        key,
        { ...thread, color: colors[key] ?? thread.color },
      ]),
    ),
  };
};

const PATTERNS = { botanica: FLORAL_PATTERN, delft: dye("delft"), marigold: dye("marigold") };

export const controls = {
  dyeLot: {
    default: "botanica",
    group: "Sheet",
    label: "Thread set",
    options: [
      { label: "Botanica", value: "botanica" },
      { label: "Marigold", value: "marigold" },
      { label: "Delft", value: "delft" },
    ],
    type: "select",
  },
  cloth: { default: "#f3efe9", group: "Sheet", label: "Cloth", type: "color" },
  ink: { default: "#5c5248", group: "Sheet", label: "Ink", type: "color" },
  title: {
    default: "73 BOTANICA // FLORA INDEX",
    group: "Sheet",
    label: "Title",
    placeholder: "Printed in the corner",
    type: "text",
  },
  grid: { default: true, group: "Sheet", label: "Ten-stitch rule", type: "boolean" },
  legend: { default: true, group: "Sheet", label: "Legends", type: "boolean" },
  strands: {
    default: 2,
    group: "Thread",
    label: "Strands",
    max: 4,
    min: 1,
    step: 1,
    type: "number",
  },
  thickness: {
    default: 0.44,
    group: "Thread",
    label: "Coverage",
    max: 0.6,
    min: 0.16,
    step: 0.02,
    type: "number",
  },
  sheen: {
    default: 0.7,
    group: "Thread",
    label: "Sheen",
    max: 1,
    min: 0,
    step: 0.05,
    type: "number",
  },
  pace: {
    default: 120,
    group: "Sewing",
    label: "Crosses per second",
    max: 240,
    min: 4,
    step: 2,
    type: "number",
  },
  method: {
    default: "rows",
    group: "Sewing",
    label: "Order",
    options: [
      { label: "Row, then back", value: "rows" },
      { label: "One at a time", value: "each" },
    ],
    type: "select",
  },
  guide: { default: true, group: "Sewing", label: "Printed guide", type: "boolean" },
  needle: { default: true, group: "Sewing", label: "Needle", type: "boolean" },
  autoPlay: { default: true, group: "Sewing", label: "Sew when idle", type: "boolean" },
} as const;

interface PreviewProps {
  dyeLot: DyeLot;
  cloth: string;
  ink: string;
  title: string;
  grid: boolean;
  legend: boolean;
  strands: number;
  thickness: number;
  sheen: number;
  pace: number;
  method: StitchMethod;
  guide: boolean;
  needle: boolean;
  autoPlay: boolean;
}

const Preview = ({
  dyeLot = controls.dyeLot.default,
  cloth = controls.cloth.default,
  ink = controls.ink.default,
  title = controls.title.default,
  grid = controls.grid.default,
  legend = controls.legend.default,
  strands = controls.strands.default,
  thickness = controls.thickness.default,
  sheen = controls.sheen.default,
  pace = controls.pace.default,
  method = controls.method.default,
  guide = controls.guide.default,
  needle = controls.needle.default,
  autoPlay = controls.autoPlay.default,
}: Partial<PreviewProps>) => (
  <main className="flex h-dvh items-center justify-center bg-[#1a1a1a] p-3 sm:p-8">
    <link
      rel="stylesheet"
      href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;700&display=swap"
      precedence="default"
    />
    <CrossStitchFloral
      autoPlay={autoPlay}
      className="aspect-48/104 h-full max-h-[840px] w-auto max-w-full font-['JetBrains_Mono',ui-monospace,monospace] shadow-[0_20px_40px_rgb(0_0_0/0.3),0_0_0_1px_#000] sm:aspect-100/72 sm:max-h-[720px]"
      cloth={cloth}
      grid={grid}
      guide={guide}
      ink={ink}
      legend={legend}
      method={method}
      needle={needle}
      pace={pace}
      pattern={PATTERNS[dyeLot]}
      sheen={sheen}
      strands={strands}
      thickness={thickness}
      title={title}
    />
  </main>
);

export default Preview;
