"use client";

import { ImageCanvasViewer } from "./image-canvas-viewer";

export const controls = {
  image: {
    default:
      "https://images.unsplash.com/photo-1682687220742-aba13b6e50ba?q=80&w=2400&auto=format&fit=crop",
    group: "Image",
    label: "Image",
    type: "image",
  },
  imageWidth: {
    default: 960,
    group: "Image",
    label: "Width at 100%",
    max: 1600,
    min: 320,
    step: 20,
    type: "number",
  },
  radius: {
    default: 16,
    group: "Image",
    label: "Corner radius",
    max: 48,
    min: 0,
    step: 1,
    type: "number",
  },
  zoomStep: {
    default: 1.5,
    group: "Zoom",
    label: "Button step",
    max: 3,
    min: 1.1,
    step: 0.1,
    type: "number",
  },
  maxZoom: {
    default: 8,
    group: "Zoom",
    label: "Max zoom",
    max: 16,
    min: 2,
    step: 1,
    type: "number",
  },
  fitRatio: {
    default: 0.8,
    group: "Zoom",
    label: "Fit size",
    max: 1,
    min: 0.4,
    step: 0.05,
    type: "number",
  },
  wheelAction: {
    default: "zoom",
    group: "Motion",
    label: "Wheel",
    options: [
      { label: "Zooms", value: "zoom" },
      { label: "Pans", value: "pan" },
    ],
    type: "select",
  },
  wheelSensitivity: {
    default: 1,
    group: "Motion",
    label: "Wheel speed",
    max: 3,
    min: 0.3,
    step: 0.1,
    type: "number",
  },
  glide: {
    default: 0.32,
    group: "Motion",
    label: "Fling glide",
    max: 1,
    min: 0,
    step: 0.02,
    type: "number",
  },
  autoPlay: { default: true, group: "Motion", label: "Autoplay", type: "boolean" },
  pattern: {
    default: "dots",
    group: "Canvas",
    label: "Pattern",
    options: [
      { label: "Dots", value: "dots" },
      { label: "Grid", value: "grid" },
      { label: "None", value: "none" },
    ],
    type: "select",
  },
  patternGap: {
    default: 24,
    group: "Canvas",
    label: "Spacing",
    max: 64,
    min: 12,
    step: 2,
    type: "number",
  },
  patternColor: { default: "#cbd5e1", group: "Canvas", label: "Pattern color", type: "color" },
  backgroundColor: { default: "#f8fafc", group: "Canvas", label: "Background", type: "color" },
} as const;

const STOPS = [
  { x: 0.472, y: 0.62, zoom: 4.4 },
  { x: 0.56, y: 0.42, zoom: 2.1 },
] as const;

interface PreviewProps {
  autoPlay: boolean;
  backgroundColor: string;
  fitRatio: number;
  glide: number;
  image: string;
  imageWidth: number;
  maxZoom: number;
  pattern: "dots" | "grid" | "none";
  patternColor: string;
  patternGap: number;
  radius: number;
  wheelAction: "pan" | "zoom";
  wheelSensitivity: number;
  zoomStep: number;
}

const Preview = ({
  autoPlay = controls.autoPlay.default,
  backgroundColor = controls.backgroundColor.default,
  fitRatio = controls.fitRatio.default,
  glide = controls.glide.default,
  image = controls.image.default,
  imageWidth = controls.imageWidth.default,
  maxZoom = controls.maxZoom.default,
  pattern = controls.pattern.default,
  patternColor = controls.patternColor.default,
  patternGap = controls.patternGap.default,
  radius = controls.radius.default,
  wheelAction = controls.wheelAction.default,
  wheelSensitivity = controls.wheelSensitivity.default,
  zoomStep = controls.zoomStep.default,
}: Partial<PreviewProps>) => (
  <main className="flex h-dvh items-center justify-center overflow-hidden">
    <ImageCanvasViewer
      globalKeys
      alt="A climber stands on a dark ridge in front of a sunlit rock spire"
      autoPlay={autoPlay}
      backgroundColor={backgroundColor}
      fitRatio={fitRatio}
      glide={glide}
      imageWidth={imageWidth}
      maxZoom={maxZoom}
      pattern={pattern}
      patternColor={patternColor}
      patternGap={patternGap}
      radius={radius}
      src={image}
      stops={STOPS}
      wheelAction={wheelAction}
      wheelSensitivity={wheelSensitivity}
      zoomStep={zoomStep}
    />
  </main>
);

export default Preview;
