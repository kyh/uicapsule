"use client";

import { useMemo } from "react";

import { CardStack } from "./card-stack";

const rootUrl = "https://d24l2zb4cwkekfpl.public.blob.vercel-storage.com/components/card-stack";

const cards = [
  { alt: "UI Capsule", href: "https://www.uicapsule.com", src: `${rootUrl}/uic.webp` },
  { alt: "KYH", href: "https://kyh.io", src: `${rootUrl}/kyh.webp` },
  { alt: "Vibed Games", href: "https://vibedgames.com", src: `${rootUrl}/vg.webp` },
  { alt: "Founding", href: "https://founding.so", src: `${rootUrl}/found.webp` },
  { alt: "Init", href: "https://init.kyh.io", src: `${rootUrl}/init.webp` },
  { alt: "TC", href: "https://tc.kyh.io", src: `${rootUrl}/tc.webp` },
  { alt: "Data Embed", href: "https://dataembed.com", src: `${rootUrl}/data.webp` },
  { alt: "Yours Sincerely", href: "https://yourssincerely.org", src: `${rootUrl}/ys.webp` },
];

export const controls = {
  cover: {
    type: "image",
    label: "First card",
    group: "Cards",
    default: cards[0]?.src ?? "",
    options: cards.map((card) => ({ label: card.alt, value: card.src })),
  },
  cardCount: {
    default: 8,
    group: "Cards",
    label: "Cards",
    max: 8,
    min: 4,
    step: 1,
    type: "number",
  },
  cardWidth: {
    default: 40,
    group: "Cards",
    label: "Card width",
    max: 50,
    min: 20,
    step: 1,
    type: "number",
  },
  aspectRatio: {
    default: 1.75,
    group: "Cards",
    label: "Aspect ratio",
    max: 2.5,
    min: 1,
    step: 0.05,
    type: "number",
  },
  radius: {
    default: 12,
    group: "Cards",
    label: "Radius",
    max: 40,
    min: 0,
    step: 1,
    type: "number",
  },
  depth: {
    default: 60,
    group: "Scene",
    label: "Depth",
    max: 120,
    min: 20,
    step: 1,
    type: "number",
  },
  rise: { default: 15, group: "Scene", label: "Rise", max: 30, min: 5, step: 1, type: "number" },
  perspective: {
    default: 150,
    group: "Scene",
    label: "Perspective",
    max: 300,
    min: 50,
    step: 5,
    type: "number",
  },
  tilt: { default: 10, group: "Scene", label: "Tilt", max: 15, min: 0, step: 1, type: "number" },
  background: { default: "#121212", group: "Scene", label: "Background", type: "color" },
  scrollSpeed: {
    default: 1,
    group: "Motion",
    label: "Scroll speed",
    max: 3,
    min: 0.25,
    step: 0.05,
    type: "number",
  },
  smoothing: {
    default: 0.8,
    group: "Motion",
    label: "Smoothing",
    max: 2,
    min: 0.1,
    step: 0.05,
    type: "number",
  },
  autoplayInterval: {
    default: 0,
    group: "Motion",
    label: "Autoplay (s)",
    max: 5,
    min: 0,
    step: 0.5,
    type: "number",
  },
} as const;

interface PreviewProps {
  aspectRatio: number;
  autoplayInterval: number;
  background: string;
  cardCount: number;
  cover: string;
  cardWidth: number;
  depth: number;
  perspective: number;
  radius: number;
  rise: number;
  scrollSpeed: number;
  smoothing: number;
  tilt: number;
}

const Preview = ({
  aspectRatio = controls.aspectRatio.default,
  autoplayInterval = controls.autoplayInterval.default,
  background = controls.background.default,
  cardCount = controls.cardCount.default,
  cover = controls.cover.default,
  cardWidth = controls.cardWidth.default,
  depth = controls.depth.default,
  perspective = controls.perspective.default,
  radius = controls.radius.default,
  rise = controls.rise.default,
  scrollSpeed = controls.scrollSpeed.default,
  smoothing = controls.smoothing.default,
  tilt = controls.tilt.default,
}: Partial<PreviewProps>) => {
  const shownCards = useMemo(() => {
    const first = cards.find((card) => card.src === cover);

    if (first) {
      return [first, ...cards.filter((card) => card !== first)].slice(0, cardCount);
    }

    if (!cover) {
      return cards.slice(0, cardCount);
    }

    return [
      { alt: "Custom cover", href: "https://www.uicapsule.com", src: cover },
      ...cards.slice(1, cardCount),
    ];
  }, [cardCount, cover]);

  return (
    <CardStack
      aspectRatio={aspectRatio}
      autoplayInterval={autoplayInterval}
      background={background}
      cardWidth={cardWidth}
      cards={shownCards}
      depth={depth}
      perspective={perspective}
      radius={radius}
      rise={rise}
      scrollSpeed={scrollSpeed}
      smoothing={smoothing}
      tilt={tilt}
    />
  );
};

export default Preview;
