"use client";

import { ClothBook } from "./cloth-book";

export const controls = {
  clothColor: { default: "#243447", group: "Cloth", label: "Linen", type: "color" },
  threadSize: {
    default: 3.4,
    group: "Cloth",
    label: "Thread size",
    max: 8,
    min: 2,
    step: 0.2,
    type: "number",
  },
  weave: {
    default: 1,
    group: "Cloth",
    label: "Weave depth",
    max: 2,
    min: 0,
    step: 0.05,
    type: "number",
  },
  deboss: {
    default: 1,
    group: "Cloth",
    label: "Stamp depth",
    max: 2.5,
    min: 0,
    step: 0.05,
    type: "number",
  },
  foilColor: { default: "#cfa056", group: "Foil", label: "Foil", type: "color" },
  titleFoilColor: { default: "#e6e4dc", group: "Foil", label: "Title foil", type: "color" },
  pigmentColor: { default: "#9db2c6", group: "Foil", label: "Pigment", type: "color" },
  glint: { default: 1, group: "Foil", label: "Glint", max: 2, min: 0, step: 0.05, type: "number" },
  rings: {
    default: 5,
    group: "Foil",
    label: "Seal rings",
    max: 12,
    min: 1,
    step: 1,
    type: "number",
  },
  pressTime: {
    default: 0.9,
    group: "Motion",
    label: "Press time",
    max: 3,
    min: 0.3,
    step: 0.1,
    type: "number",
  },
  tilt: { default: 7, group: "Motion", label: "Tilt", max: 18, min: 0, step: 1, type: "number" },
  drift: {
    default: 1,
    group: "Motion",
    label: "Light drift",
    max: 3,
    min: 0,
    step: 0.1,
    type: "number",
  },
  autoPlay: { default: true, group: "Motion", label: "Stamps by itself", type: "boolean" },
  size: {
    default: 1,
    group: "Motion",
    label: "Size",
    max: 1.15,
    min: 0.5,
    step: 0.05,
    type: "number",
  },
  title: {
    default: "Hollow Meridian",
    group: "Copy",
    label: "Title",
    placeholder: "Hollow Meridian",
    type: "text",
  },
  author: {
    default: "Odile Marren",
    group: "Copy",
    label: "Author",
    placeholder: "Odile Marren",
    type: "text",
  },
  edition: {
    default: "First Impression",
    group: "Copy",
    label: "Edition",
    placeholder: "First Impression",
    type: "text",
  },
} as const;

interface PreviewProps {
  author: string;
  autoPlay: boolean;
  clothColor: string;
  deboss: number;
  drift: number;
  edition: string;
  foilColor: string;
  glint: number;
  pigmentColor: string;
  pressTime: number;
  rings: number;
  size: number;
  threadSize: number;
  tilt: number;
  title: string;
  titleFoilColor: string;
  weave: number;
}

const Preview = ({
  author = controls.author.default,
  autoPlay = controls.autoPlay.default,
  clothColor = controls.clothColor.default,
  deboss = controls.deboss.default,
  drift = controls.drift.default,
  edition = controls.edition.default,
  foilColor = controls.foilColor.default,
  glint = controls.glint.default,
  pigmentColor = controls.pigmentColor.default,
  pressTime = controls.pressTime.default,
  rings = controls.rings.default,
  size = controls.size.default,
  threadSize = controls.threadSize.default,
  tilt = controls.tilt.default,
  title = controls.title.default,
  titleFoilColor = controls.titleFoilColor.default,
  weave = controls.weave.default,
}: Partial<PreviewProps>) => (
  <main className="flex h-dvh items-center justify-center overflow-hidden bg-[#1a2634] bg-[radial-gradient(circle_at_20%_20%,#2a3b4f_0%,#1a2634_60%)]">
    <ClothBook
      author={author}
      autoPlay={autoPlay}
      className="size-full"
      clothColor={clothColor}
      deboss={deboss}
      drift={drift}
      edition={edition}
      foilColor={foilColor}
      glint={glint}
      pigmentColor={pigmentColor}
      pressTime={pressTime}
      rings={rings}
      size={size}
      threadSize={threadSize}
      tilt={tilt}
      title={title}
      titleFoilColor={titleFoilColor}
      weave={weave}
    />
  </main>
);

export default Preview;
