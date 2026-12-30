"use client";

import { JiggleMode, JiggleModeToolbar, JiggleModeGrid, JiggleModeDock } from "./jiggle-mode";

export const controls = {
  wobbleAngle: {
    default: 2,
    group: "Motion",
    label: "Wobble",
    max: 6,
    min: 0.5,
    step: 0.25,
    type: "number",
  },
  wobbleDuration: {
    default: 0.13,
    group: "Motion",
    label: "Wobble period",
    max: 0.4,
    min: 0.08,
    step: 0.01,
    type: "number",
  },
  longPressMs: {
    default: 450,
    group: "Motion",
    label: "Hold time",
    max: 1200,
    min: 150,
    step: 50,
    type: "number",
  },
  liftScale: {
    default: 1.14,
    group: "Motion",
    label: "Drag lift",
    max: 1.4,
    min: 1,
    step: 0.02,
    type: "number",
  },
  appCount: {
    default: 20,
    group: "Layout",
    label: "Apps",
    max: 20,
    min: 4,
    step: 1,
    type: "number",
  },
  showLabels: { default: true, group: "Layout", label: "Labels", type: "boolean" },
  showDock: { default: true, group: "Layout", label: "Dock", type: "boolean" },
  hint: {
    default: "Hold an icon to edit",
    group: "Layout",
    label: "Hint",
    placeholder: "No hint",
    type: "text",
  },
  wallpaper: { default: "#31234e", group: "Color", label: "Wallpaper", type: "color" },
  glowTop: { default: "#7051ad", group: "Color", label: "Top glow", type: "color" },
  glowRight: { default: "#5843a2", group: "Color", label: "Right glow", type: "color" },
  glowBottom: { default: "#be67ac", group: "Color", label: "Bottom glow", type: "color" },
} as const;

interface PreviewProps {
  appCount: number;
  glowBottom: string;
  glowRight: string;
  glowTop: string;
  hint: string;
  liftScale: number;
  longPressMs: number;
  showDock: boolean;
  showLabels: boolean;
  wallpaper: string;
  wobbleAngle: number;
  wobbleDuration: number;
}

const Preview = ({
  appCount = controls.appCount.default,
  glowBottom = controls.glowBottom.default,
  glowRight = controls.glowRight.default,
  glowTop = controls.glowTop.default,
  hint = controls.hint.default,
  liftScale = controls.liftScale.default,
  longPressMs = controls.longPressMs.default,
  showDock = controls.showDock.default,
  showLabels = controls.showLabels.default,
  wallpaper = controls.wallpaper.default,
  wobbleAngle = controls.wobbleAngle.default,
  wobbleDuration = controls.wobbleDuration.default,
}: Partial<PreviewProps>) => (
  <main
    className="grid h-dvh place-items-center overflow-hidden bg-[#31234e]"
    style={{ gridTemplateColumns: "100%" }}
  >
    <div style={{ zoom: "min(1, tan(atan2(96vw, 352px)), tan(atan2(96dvh, 670px)))" }}>
      <JiggleMode
        key={appCount}
        appCount={appCount}
        glowColors={[glowTop, glowRight, glowBottom]}
        hint={hint}
        liftScale={liftScale}
        longPressMs={longPressMs}

        showLabels={showLabels}
        wallpaper={wallpaper}
        wobbleAngle={wobbleAngle}
        wobbleDuration={wobbleDuration}
      >
        <JiggleModeToolbar />
        <JiggleModeGrid />
        {showDock && <JiggleModeDock />}
      </JiggleMode>
    </div>
  </main>
);

export default Preview;
