"use client";

import {
  SeekFilmstrip,
  SeekFilmstripViewport,
  SeekFilmstripTimeline,
  SeekFilmstripControls,
} from "./seek-filmstrip";

export const controls = {
  frameCount: {
    default: 12,
    group: "Filmstrip",
    label: "Strip frames",
    max: 24,
    min: 4,
    step: 1,
    type: "number",
  },
  previewWidth: {
    default: 176,
    group: "Filmstrip",
    label: "Preview width",
    max: 260,
    min: 120,
    step: 2,
    type: "number",
  },
  scrubDim: {
    default: 0.3,
    group: "Filmstrip",
    label: "Scrub dim",
    max: 0.8,
    min: 0,
    step: 0.05,
    type: "number",
  },
  response: {
    type: "spring",
    group: "Motion",
    label: "Spring",
    default: { stiffness: 420, damping: 32, mass: 1 },
  },
  restart: { type: "action", default: 0, group: "Playback", label: "Replay from start time" },
  autoplay: { default: true, group: "Playback", label: "Autoplay", type: "boolean" },
  loopSeconds: {
    default: 48,
    group: "Playback",
    label: "Day length (s)",
    max: 120,
    min: 6,
    step: 1,
    type: "number",
  },
  startHour: {
    default: 7.2,
    group: "Playback",
    label: "Start time (h)",
    max: 23.9,
    min: 0,
    step: 0.1,
    type: "number",
  },
  title: {
    default: "The crossing",
    group: "Style",
    label: "Title",
    placeholder: "Caption",
    type: "text",
  },
  accent: { default: "#ffffff", group: "Style", label: "Accent", type: "color" },
  panelColor: { default: "#191c22", group: "Style", label: "Panel", type: "color" },
} as const;

interface PreviewProps {
  accent: string;
  autoplay: boolean;
  response:
    | { stiffness: number; damping: number; mass: number }
    | { visualDuration: number; bounce: number }
    | { duration: number; ease: readonly [number, number, number, number] };
  frameCount: number;
  loopSeconds: number;
  panelColor: string;
  previewWidth: number;
  scrubDim: number;
  startHour: number;
  restart: number;
  title: string;
}

const Preview = ({
  accent = controls.accent.default,
  autoplay = controls.autoplay.default,
  response = controls.response.default,
  frameCount = controls.frameCount.default,
  loopSeconds = controls.loopSeconds.default,
  panelColor = controls.panelColor.default,
  previewWidth = controls.previewWidth.default,
  scrubDim = controls.scrubDim.default,
  startHour = controls.startHour.default,
  restart = controls.restart.default,
  title = controls.title.default,
}: Partial<PreviewProps>) => (
  <main
    className="grid h-dvh place-items-center overflow-hidden bg-[#090909]"
    style={{ gridTemplateColumns: "100%" }}
  >
    <div style={{ zoom: "min(1, tan(atan2(96vw, 720px)), tan(atan2(96dvh, 450px)))" }}>
      <SeekFilmstrip
        key={`${restart}-${String(startHour)}-${String(autoplay)}`}
        accent={accent}
        autoplay={autoplay}
        response={response}
        frameCount={frameCount}
        loopSeconds={loopSeconds}
        panelColor={panelColor}
        previewWidth={previewWidth}
        scrubDim={scrubDim}
        startTime={startHour / 24}
        title={title}
      >
        <SeekFilmstripViewport />
        <div className="px-6 pt-4 pb-5">
          <SeekFilmstripTimeline />

          <SeekFilmstripControls />
        </div>
      </SeekFilmstrip>
    </div>
  </main>
);

export default Preview;
