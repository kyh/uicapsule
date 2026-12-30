"use client";

import { MarsPoster } from "./mars-poster";
import { LANDING_SITES } from "./sites";

export const controls = {
  title: { default: "MARS", group: "Poster", label: "Title", placeholder: "Planet", type: "text" },
  mission: {
    default: "Mission 2034",
    group: "Poster",
    label: "Mission",
    placeholder: "Mission",
    type: "text",
  },
  names: { default: false, group: "Poster", label: "Site names", type: "boolean" },
  grain: {
    default: 1,
    group: "Globe",
    label: "Pattern scale",
    max: 2,
    min: 0.4,
    step: 0.05,
    type: "number",
  },
  density: {
    default: 0,
    group: "Globe",
    label: "Ink coverage",
    max: 0.4,
    min: -0.4,
    step: 0.02,
    type: "number",
  },
  landmarks: { default: true, group: "Globe", label: "Landforms", type: "boolean" },
  friction: {
    default: 0.9,
    group: "Motion",
    label: "Friction",
    max: 3,
    min: 0.3,
    step: 0.05,
    type: "number",
  },
  homing: {
    default: 1.6,
    group: "Motion",
    label: "Landing (s)",
    max: 4,
    min: 0.6,
    step: 0.1,
    type: "number",
  },
  drift: {
    default: 0.03,
    group: "Motion",
    label: "Drift",
    max: 0.3,
    min: 0,
    step: 0.01,
    type: "number",
  },
  autoplay: { default: true, group: "Motion", label: "Autoplay", type: "boolean" },
  paper: { default: "#e6e2d6", group: "Inks", label: "Paper", type: "color" },
  rust: { default: "#cc5a38", group: "Inks", label: "Rust", type: "color" },
  forest: { default: "#2a5a43", group: "Inks", label: "Green", type: "color" },
  ink: { default: "#121212", group: "Inks", label: "Black", type: "color" },
} as const;

interface PreviewProps {
  autoplay: boolean;
  density: number;
  drift: number;
  forest: string;
  friction: number;
  grain: number;
  homing: number;
  ink: string;
  landmarks: boolean;
  mission: string;
  names: boolean;
  paper: string;
  rust: string;
  title: string;
}

const Preview = ({
  autoplay = controls.autoplay.default,
  density = controls.density.default,
  drift = controls.drift.default,
  forest = controls.forest.default,
  friction = controls.friction.default,
  grain = controls.grain.default,
  homing = controls.homing.default,
  ink = controls.ink.default,
  landmarks = controls.landmarks.default,
  mission = controls.mission.default,
  names = controls.names.default,
  paper = controls.paper.default,
  rust = controls.rust.default,
  title = controls.title.default,
}: Partial<PreviewProps>) => (
  <div className="h-dvh overflow-auto">
    <MarsPoster
      autoplay={autoplay}
      copy={{ mission, title }}
      density={density}
      drift={drift}
      forest={forest}
      friction={friction}
      grain={grain}
      homing={homing}
      ink={ink}
      landmarks={landmarks}
      names={names}
      paper={paper}
      rust={rust}
      sites={LANDING_SITES}
      soil={rust === controls.rust.default ? undefined : rust}
    />
  </div>
);

export default Preview;
