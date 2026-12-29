"use client";

import { DitherBook } from "./dither-book";

export const controls = {
  density: {
    default: 42,
    group: "Cover",
    label: "Dot rows",
    max: 80,
    min: 16,
    step: 2,
    type: "number",
  },
  swell: {
    default: 0.8,
    group: "Cover",
    label: "Pointer swell",
    max: 1,
    min: 0,
    step: 0.05,
    type: "number",
  },
  drift: {
    default: 1,
    group: "Cover",
    label: "Drift speed",
    max: 4,
    min: 0,
    step: 0.25,
    type: "number",
  },
  ink: { default: "#0a1fdb", group: "Cover", label: "Ink", type: "color" },
  paper: { default: "#f4f4f0", group: "Cover", label: "Paper", type: "color" },
  thickness: {
    default: 46,
    group: "Book",
    label: "Thickness",
    max: 90,
    min: 16,
    step: 2,
    type: "number",
  },
  size: {
    default: 1,
    group: "Book",
    label: "Size",
    max: 1.2,
    min: 0.6,
    step: 0.05,
    type: "number",
  },
  stage: { default: "#e8e6e1", group: "Book", label: "Stage", type: "color" },
  autoPlay: { default: true, group: "Motion", label: "Auto-play", type: "boolean" },
  sensitivity: {
    default: 0.45,
    group: "Motion",
    label: "Turn per pixel",
    max: 1,
    min: 0.15,
    step: 0.05,
    type: "number",
  },
  inertia: {
    default: 1,
    group: "Motion",
    label: "Inertia",
    max: 2,
    min: 0,
    step: 0.1,
    type: "number",
  },
  title: {
    default: "Lattice",
    group: "Copy",
    label: "Title",
    placeholder: "Book title",
    type: "text",
  },
  author: {
    default: "Ilse Marrow",
    group: "Copy",
    label: "Author",
    placeholder: "Author",
    type: "text",
  },
} as const;

interface PreviewProps {
  author: string;
  autoPlay: boolean;
  density: number;
  drift: number;
  inertia: number;
  ink: string;
  paper: string;
  sensitivity: number;
  size: number;
  stage: string;
  swell: number;
  thickness: number;
  title: string;
}

const Preview = ({
  author = controls.author.default,
  autoPlay = controls.autoPlay.default,
  density = controls.density.default,
  drift = controls.drift.default,
  inertia = controls.inertia.default,
  ink = controls.ink.default,
  paper = controls.paper.default,
  sensitivity = controls.sensitivity.default,
  size = controls.size.default,
  stage = controls.stage.default,
  swell = controls.swell.default,
  thickness = controls.thickness.default,
  title = controls.title.default,
}: Partial<PreviewProps>) => (
  <main
    className="flex h-dvh items-center justify-center overflow-hidden bg-[radial-gradient(circle_at_50%_50%,rgb(255_255_255/0.4)_0%,transparent_70%)]"
    style={{ backgroundColor: stage }}
  >
    <DitherBook
      author={author}
      autoPlay={autoPlay}
      density={density}
      drift={drift}
      inertia={inertia}
      ink={ink}
      paper={paper}
      sensitivity={sensitivity}
      size={size}
      swell={swell}
      thickness={thickness}
      title={title}
    />
  </main>
);

export default Preview;
