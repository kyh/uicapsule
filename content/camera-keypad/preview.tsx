"use client";

import { CameraKeypad } from "./camera-keypad";
import { CameraKeypadPanel } from "./keypad-panel";
import { CameraKeypadViewfinder } from "./viewfinder";

export const controls = {
  travel: {
    default: 3,
    group: "Keys",
    label: "Key travel",
    max: 6,
    min: 1,
    step: 0.5,
    type: "number",
  },
  keyRadius: {
    default: 10,
    group: "Keys",
    label: "Corner radius",
    max: 18,
    min: 2,
    step: 1,
    type: "number",
  },
  speed: {
    default: 1,
    group: "Head",
    label: "Hold speed",
    max: 2.5,
    min: 0.3,
    step: 0.1,
    type: "number",
  },
  smoothing: {
    default: 0.34,
    group: "Head",
    label: "Glide",
    max: 1.2,
    min: 0.08,
    step: 0.02,
    type: "number",
  },
  repeatDelay: {
    default: 260,
    group: "Head",
    label: "Hold delay",
    max: 700,
    min: 80,
    step: 20,
    type: "number",
  },
  viewfinder: { default: true, group: "View", label: "Viewfinder", type: "boolean" },
  aperture: {
    default: 22,
    group: "View",
    label: "Background blur",
    max: 48,
    min: 0,
    step: 1,
    type: "number",
  },
  autoPlay: { default: true, group: "View", label: "Autoplay", type: "boolean" },
  keyColor: { default: "#f5f5f5", group: "Color", label: "Keys", type: "color" },
  actionColor: { default: "#111111", group: "Color", label: "Snapshot key", type: "color" },
  padColor: { default: "#fcfcfc", group: "Color", label: "Body", type: "color" },
  background: { default: "#f2f2f2", group: "Color", label: "Backdrop", type: "color" },
  title: {
    default: "Camera System",
    group: "Copy",
    label: "Title",
    placeholder: "Camera name",
    type: "text",
  },
  status: {
    default: "Online",
    group: "Copy",
    label: "Status",
    placeholder: "Status",
    type: "text",
  },
} as const;

interface PreviewProps {
  actionColor: string;
  aperture: number;
  autoPlay: boolean;
  background: string;
  keyColor: string;
  keyRadius: number;
  padColor: string;
  repeatDelay: number;
  smoothing: number;
  speed: number;
  status: string;
  title: string;
  travel: number;
  viewfinder: boolean;
}

const Preview = ({
  actionColor = controls.actionColor.default,
  aperture = controls.aperture.default,
  autoPlay = controls.autoPlay.default,
  background = controls.background.default,
  keyColor = controls.keyColor.default,
  keyRadius = controls.keyRadius.default,
  padColor = controls.padColor.default,
  repeatDelay = controls.repeatDelay.default,
  smoothing = controls.smoothing.default,
  speed = controls.speed.default,
  status = controls.status.default,
  title = controls.title.default,
  travel = controls.travel.default,
  viewfinder = controls.viewfinder.default,
}: Partial<PreviewProps>) => (
  <main
    className="flex h-dvh items-center justify-center overflow-hidden"
    style={{ backgroundColor: background }}
  >
    <link
      rel="stylesheet"
      href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&display=swap"
      precedence="default"
    />
    <CameraKeypad
      globalKeys
      actionColor={actionColor}
      aperture={aperture}
      autoPlay={autoPlay}
      className="[zoom:min(1.3,tan(atan2(100dvh,760px)))] sm:[zoom:min(1.3,tan(atan2(100vw,900px)),tan(atan2(100dvh,560px)))]"
      keyColor={keyColor}
      keyRadius={keyRadius}
      padColor={padColor}
      repeatDelay={repeatDelay}
      smoothing={smoothing}
      speed={speed}
      travel={travel}
    >
      {viewfinder ? <CameraKeypadViewfinder className="sm:w-120" /> : null}
      <CameraKeypadPanel status={status} title={title} />
    </CameraKeypad>
  </main>
);

export default Preview;
