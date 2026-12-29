"use client";

import type { Phosphor } from "./fig-os";
import { defaultStickers } from "./fig-stickers";
import { RetroComputerLanding } from "./retro-computer-landing";

export const controls = {
  caseColor: { default: "#E0DCCF", group: "Machine", label: "Case", type: "color" },
  phosphor: {
    default: "white",
    group: "Machine",
    label: "Phosphor",
    options: [
      { label: "Paper white", value: "white" },
      { label: "Amber", value: "amber" },
      { label: "Green", value: "green" },
    ],
    type: "select",
  },
  scanlines: {
    default: 1,
    group: "Machine",
    label: "Scanlines",
    max: 2,
    min: 0,
    step: 0.1,
    type: "number",
  },
  restAngle: {
    default: -15,
    group: "Machine",
    label: "Resting angle",
    max: 20,
    min: -30,
    step: 1,
    type: "number",
  },
  tilt: {
    default: 10,
    group: "Machine",
    label: "Pointer turn",
    max: 24,
    min: 0,
    step: 1,
    type: "number",
  },
  legends: { default: true, group: "Machine", label: "Key legends", type: "boolean" },
  stickers: { default: true, group: "Machine", label: "Stickers", type: "boolean" },
  typeface: {
    default: "times",
    group: "Page",
    label: "Typeface",
    options: [
      { label: "Times", value: "times" },
      { label: "Garamond", value: "garamond" },
    ],
    type: "select",
  },
  background: { default: "#f4f1e6", group: "Page", label: "Paper", type: "color" },
  product: { default: "Fig Mint.", group: "Page", label: "Product", type: "text" },
  autoPlay: { default: true, group: "Demo", label: "Runs by itself", type: "boolean" },
  typeDelay: {
    default: 70,
    group: "Demo",
    label: "Keystroke (ms)",
    max: 200,
    min: 20,
    step: 5,
    type: "number",
  },
  memo: {
    default:
      "Good morning. Your memo is drafted, your files are sorted, and your calendar is set. Ready when you are.",
    group: "Demo",
    label: "Memo",
    type: "text",
  },
} as const;

interface PreviewProps {
  autoPlay: boolean;
  background: string;
  caseColor: string;
  legends: boolean;
  memo: string;
  phosphor: Phosphor;
  product: string;
  restAngle: number;
  scanlines: number;
  stickers: boolean;
  tilt: number;
  typeDelay: number;
  typeface: "garamond" | "times";
}

const Preview = ({
  autoPlay = controls.autoPlay.default,
  background = controls.background.default,
  caseColor = controls.caseColor.default,
  legends = controls.legends.default,
  memo = controls.memo.default,
  phosphor = controls.phosphor.default,
  product = controls.product.default,
  restAngle = controls.restAngle.default,
  scanlines = controls.scanlines.default,
  stickers = controls.stickers.default,
  tilt = controls.tilt.default,
  typeDelay = controls.typeDelay.default,
  typeface = controls.typeface.default,
}: Partial<PreviewProps>) => (
  <RetroComputerLanding
    key={memo}
    background={background}
    product={product}
    typeface={typeface}
    computer={{
      autoPlay,
      caseColor,
      legends,
      memo,
      phosphor,
      restAngle,
      scanlines,
      stickers: stickers ? defaultStickers : [],
      tilt,
      typeDelay,
    }}
  />
);

export default Preview;
