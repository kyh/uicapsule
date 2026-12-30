"use client";

import { DrumPicker, DrumPickerHeader, DrumPickerWheels } from "./drum-picker";

export const controls = {
  itemHeight: {
    default: 38,
    group: "Wheel",
    label: "Row height",
    max: 48,
    min: 28,
    step: 1,
    type: "number",
  },
  visibleItems: {
    default: 7,
    group: "Wheel",
    label: "Visible rows",
    max: 9,
    min: 5,
    step: 2,
    type: "number",
  },
  curvature: {
    default: 62,
    group: "Wheel",
    label: "Curvature",
    max: 80,
    min: 0,
    step: 1,
    type: "number",
  },
  glide: {
    default: 220,
    group: "Wheel",
    label: "Glide",
    max: 600,
    min: 80,
    step: 10,
    type: "number",
  },
  momentum: {
    default: 0.55,
    group: "Wheel",
    label: "Momentum",
    max: 1,
    min: 0.2,
    step: 0.05,
    type: "number",
  },
  fog: { default: true, group: "Wheel", label: "Edge fog", type: "boolean" },
  format: {
    default: "12h",
    group: "Time",
    label: "Format",
    options: [
      { label: "12-hour", value: "12h" },
      { label: "24-hour", value: "24h" },
    ],
    type: "select",
  },
  minuteStep: {
    default: "1",
    group: "Time",
    label: "Minute step",
    options: [
      { label: "1 min", value: "1" },
      { label: "5 min", value: "5" },
      { label: "15 min", value: "15" },
    ],
    type: "select",
  },
  initialHour: {
    default: 9,
    group: "Time",
    label: "Start hour",
    max: 23,
    min: 0,
    step: 1,
    type: "number",
  },
  initialMinute: {
    default: 41,
    group: "Time",
    label: "Start minute",
    max: 59,
    min: 0,
    step: 1,
    type: "number",
  },
  accent: { default: "#ef481b", group: "Color", label: "Accent", type: "color" },
  surface: { default: "#eae9df", group: "Color", label: "Surface", type: "color" },
  textColor: { default: "#25251f", group: "Color", label: "Text", type: "color" },
  title: { default: "Alarm", group: "Copy", label: "Title", placeholder: "Alarm", type: "text" },
  hint: {
    default: "",
    group: "Copy",
    label: "Hint",
    placeholder: "Hint text",
    type: "text",
  },
} as const;

interface PreviewProps {
  format: "12h" | "24h";
  minuteStep: "1" | "5" | "15";
  initialHour: number;
  initialMinute: number;
  itemHeight: number;
  visibleItems: number;
  curvature: number;
  glide: number;
  momentum: number;
  fog: boolean;
  accent: string;
  surface: string;
  textColor: string;
  title: string;
  hint: string;
}

const Preview = ({
  format = controls.format.default,
  minuteStep = controls.minuteStep.default,
  initialHour = controls.initialHour.default,
  initialMinute = controls.initialMinute.default,
  itemHeight = controls.itemHeight.default,
  visibleItems = controls.visibleItems.default,
  curvature = controls.curvature.default,
  glide = controls.glide.default,
  momentum = controls.momentum.default,
  fog = controls.fog.default,
  accent = controls.accent.default,
  surface = controls.surface.default,
  textColor = controls.textColor.default,
  title = controls.title.default,
  hint = controls.hint.default,
}: Partial<PreviewProps>) => (
  <main
    className="grid h-dvh place-items-center overflow-hidden bg-[#b9b8b2]"
    style={{ gridTemplateColumns: "100%" }}
  >
    <div style={{ zoom: "min(1, tan(atan2(96vw, 370px)), tan(atan2(96dvh, 420px)))" }}>
      <DrumPicker
        key={`${format}-${minuteStep}-${initialHour}-${initialMinute}-${itemHeight}`}
        format={format}
        minuteStep={Number(minuteStep)}
        initialHour={initialHour}
        initialMinute={initialMinute}
        itemHeight={itemHeight}
        visibleItems={visibleItems}
        curvature={curvature}
        glide={glide}
        momentum={momentum}
        fog={fog}
        accent={accent}
        surface={surface}
        textColor={textColor}
        title={title}
        hint={hint}
      >
        <DrumPickerHeader />
        <DrumPickerWheels />
      </DrumPicker>
    </div>
  </main>
);

export default Preview;
