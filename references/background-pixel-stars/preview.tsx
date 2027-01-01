"use client";

import { useLayoutEffect, useRef } from "react";
import { BackgroundPixelStars, STAR_PALETTES } from "./background-pixel-stars";

export const controls = {
  palette: {
    default: "retro",
    group: "Stars",
    label: "Palette",
    options: [
      { label: "Retro", value: "retro" },
      { label: "Mono", value: "mono" },
      { label: "Warm", value: "warm" },
      { label: "Cool", value: "cool" },
    ],
    type: "select",
  },
  density: {
    default: 4,
    group: "Stars",
    label: "Density",
    max: 30,
    min: 0.5,
    step: 0.5,
    type: "number",
  },
  pixelSize: {
    default: 5,
    group: "Stars",
    label: "Pixel size",
    max: 12,
    min: 1,
    step: 1,
    type: "number",
  },
  twinkleProbability: {
    default: 0.7,
    group: "Twinkle",
    label: "Twinkle chance",
    max: 1,
    min: 0,
    step: 0.05,
    type: "number",
  },
  twinklePeriod: {
    default: [2, 4],
    min: 0.5,
    max: 8,
    step: 0.5,
    label: "Period (s)",
    group: "Twinkle",
    type: "range",
  },
  reshuffleInterval: {
    default: 5,
    group: "Twinkle",
    label: "Reshuffle every (s)",
    max: 20,
    min: 1,
    step: 1,
    type: "number",
  },
  reshuffleFraction: {
    default: 0.15,
    group: "Twinkle",
    label: "Reshuffle amount",
    max: 1,
    min: 0.05,
    step: 0.05,
    type: "number",
  },
  fps: {
    default: 16,
    group: "Twinkle",
    label: "Frame rate",
    max: 60,
    min: 4,
    step: 1,
    type: "number",
  },
  shootingStarInterval: {
    default: 4,
    group: "Meteors",
    label: "Meteor every (s)",
    max: 15,
    min: 0.5,
    step: 0.5,
    type: "number",
  },
  shootingStarSpeed: {
    default: 8,
    group: "Meteors",
    label: "Meteor speed",
    max: 30,
    min: 2,
    step: 1,
    type: "number",
  },
  shootingStarPixelSize: {
    default: 2,
    group: "Meteors",
    label: "Meteor pixel",
    max: 6,
    min: 1,
    step: 1,
    type: "number",
  },
  shootingStarColor: { default: "#ffffff", group: "Meteors", label: "Meteor", type: "color" },
  trailColor: { default: "#b4f2ff", group: "Meteors", label: "Trail", type: "color" },
  flight: {
    default: "M 4 8 C 32 10 70 48 96 92",
    label: "Flight path",
    type: "path",
    group: "Test meteor",
  },
  travel: { default: 0, duration: 2, label: "Travel", type: "progress", group: "Test meteor" },
  trace: { type: "monitor", source: "travel", group: "Test meteor", label: "Travel history" },
  background: { default: "#000000", group: "Backdrop", label: "Background", type: "color" },
  texture: { default: true, group: "Backdrop", label: "Backdrop texture", type: "boolean" },
} as const;

interface PreviewProps {
  background: string;
  density: number;
  fps: number;
  twinklePeriod: readonly [number, number];
  flight: string;
  travel: number;
  palette: keyof typeof STAR_PALETTES;
  pixelSize: number;
  reshuffleFraction: number;
  reshuffleInterval: number;
  shootingStarColor: string;
  shootingStarInterval: number;
  shootingStarPixelSize: number;
  shootingStarSpeed: number;
  texture: boolean;
  trailColor: string;
  twinkleProbability: number;
}

const textureImage =
  "url('https://d24l2zb4cwkekfpl.public.blob.vercel-storage.com/components/background-pixel-stars/bg.png')";

const TestMeteor = ({
  flight,
  travel,
  shootingStarColor,
  trailColor,
  shootingStarPixelSize,
}: Pick<
  PreviewProps,
  "flight" | "travel" | "shootingStarColor" | "trailColor" | "shootingStarPixelSize"
>) => {
  const path = useRef<SVGPathElement>(null);
  const star = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const curve = path.current;

    if (curve?.getAttribute("d") === flight && star.current) {
      const point = curve.getPointAtLength(curve.getTotalLength() * travel);
      star.current.style.left = `${point.x}%`;
      star.current.style.top = `${point.y}%`;
    }
  }, [flight, travel]);

  return (
    <div className="pointer-events-none fixed inset-0">
      <svg
        className="absolute inset-0 size-full"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        aria-hidden
      >
        <path
          ref={path}
          d={flight}
          fill="none"
          stroke={trailColor}
          pathLength="1"
          strokeDasharray="0.12 1"
          strokeDashoffset={0.12 - travel}
          strokeWidth={shootingStarPixelSize}
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <div
        ref={star}
        className="absolute -translate-1/2"
        style={{
          background: shootingStarColor,
          width: shootingStarPixelSize * 2,
          height: shootingStarPixelSize * 2,
          boxShadow: `0 0 8px ${trailColor}`,
        }}
      />
    </div>
  );
};

const Preview = ({
  background = controls.background.default,
  density = controls.density.default,
  fps = controls.fps.default,
  twinklePeriod = controls.twinklePeriod.default,
  flight = controls.flight.default,
  travel = controls.travel.default,
  palette = controls.palette.default,
  pixelSize = controls.pixelSize.default,
  reshuffleFraction = controls.reshuffleFraction.default,
  reshuffleInterval = controls.reshuffleInterval.default,
  shootingStarColor = controls.shootingStarColor.default,
  shootingStarInterval = controls.shootingStarInterval.default,
  shootingStarPixelSize = controls.shootingStarPixelSize.default,
  shootingStarSpeed = controls.shootingStarSpeed.default,
  texture = controls.texture.default,
  trailColor = controls.trailColor.default,
  twinkleProbability = controls.twinkleProbability.default,
}: Partial<PreviewProps>) => (
  <div
    className="h-dvh w-dvw bg-[size:10px]"
    style={{
      backgroundBlendMode: "screen",
      backgroundColor: background,
      backgroundImage: texture ? textureImage : "none",
    }}
  >
    <BackgroundPixelStars
      colors={STAR_PALETTES[palette]}
      density={density}
      fps={fps}
      maxTwinklePeriod={twinklePeriod[1]}
      minTwinklePeriod={twinklePeriod[0]}
      pixelSize={pixelSize}
      reshuffleFraction={reshuffleFraction}
      reshuffleInterval={reshuffleInterval}
      shootingStarColor={shootingStarColor}
      shootingStarInterval={shootingStarInterval}
      shootingStarPixelSize={shootingStarPixelSize}
      shootingStarSpeed={shootingStarSpeed}
      trailColor={trailColor}
      twinkleProbability={twinkleProbability}
    />
    {travel > 0 && (
      <TestMeteor
        flight={flight}
        travel={travel}
        shootingStarPixelSize={shootingStarPixelSize}
        shootingStarColor={shootingStarColor}
        trailColor={trailColor}
      />
    )}
  </div>
);

export default Preview;
