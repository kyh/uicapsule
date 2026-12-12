"use client";

import {
  ScreenshotCapture,
  ScreenshotCaptureSurface,
  ScreenshotCaptureTrigger,
} from "./screenshot-capture";
import type { ThumbnailCorner } from "./screenshot-capture";

export const controls = {
  thumbScale: {
    default: 0.2,
    group: "Thumbnail",
    label: "Thumbnail size",
    max: 0.23,
    min: 0.12,
    step: 0.01,
    type: "number",
  },
  corner: {
    default: "left",
    group: "Thumbnail",
    label: "Corner",
    options: [
      { label: "Bottom left", value: "left" },
      { label: "Bottom right", value: "right" },
    ],
    type: "select",
  },
  linger: {
    default: 4.5,
    group: "Motion",
    label: "Linger (s)",
    max: 10,
    min: 1,
    step: 0.5,
    type: "number",
  },
  bounce: {
    default: 0.22,
    group: "Motion",
    label: "Bounce",
    max: 0.6,
    min: 0,
    step: 0.02,
    type: "number",
  },
  flash: { default: true, group: "Motion", label: "Flash", type: "boolean" },
  ringColor: { default: "#ffffff", group: "Style", label: "Border", type: "color" },
  eyebrow: {
    default: "Alta Pusteria",
    group: "Copy",
    label: "Eyebrow",
    placeholder: "Alta Pusteria",
    type: "text",
  },
  title: {
    default: "Dolomiti",
    group: "Copy",
    label: "Title",
    placeholder: "Dolomiti",
    type: "text",
  },
  label: {
    default: "Screenshot",
    group: "Copy",
    label: "Button",
    placeholder: "Screenshot",
    type: "text",
  },
  hint: {
    default: "Swipe the print away",
    group: "Copy",
    label: "Hint",
    placeholder: "Hint text",
    type: "text",
  },
} as const;

interface PreviewProps {
  bounce: number;
  corner: ThumbnailCorner;
  eyebrow: string;
  flash: boolean;
  hint: string;
  label: string;
  linger: number;
  ringColor: string;
  thumbScale: number;
  title: string;
}

const Preview = ({
  bounce = controls.bounce.default,
  corner = controls.corner.default,
  eyebrow = controls.eyebrow.default,
  flash = controls.flash.default,
  hint = controls.hint.default,
  label = controls.label.default,
  linger = controls.linger.default,
  ringColor = controls.ringColor.default,
  thumbScale = controls.thumbScale.default,
  title = controls.title.default,
}: Partial<PreviewProps>) => (
  <main
    className="grid h-dvh place-items-center overflow-hidden bg-[#342e38]"
    style={{ gridTemplateColumns: "100%" }}
  >
    <div style={{ zoom: "min(1, tan(atan2(96vw, 400px)), tan(atan2(96dvh, 560px)))" }}>
      <ScreenshotCapture
        bounce={bounce}
        corner={corner}
        eyebrow={eyebrow}
        flash={flash}
        hint={hint}
        label={label}
        lingerMs={linger * 1000}
        ringColor={ringColor}
        thumbScale={thumbScale}
        title={title}
      >
        <ScreenshotCaptureSurface />
        <ScreenshotCaptureTrigger />
      </ScreenshotCapture>
    </div>
  </main>
);

export default Preview;
