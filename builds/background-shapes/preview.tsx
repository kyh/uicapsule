"use client";

import { useEffect, useMemo, useState } from "react";

import { BackgroundGlyphs } from "./background-shapes";

export const controls = {
  color: { default: "#ffffff", label: "Glyph color", type: "color" },
  background: { default: "linear-gradient(135deg, #2164d6 0%, #2164d6 100%)", type: "gradient" },
  seed: { type: "seed", min: 0, max: 99_999, default: 42 },
  cellSize: { default: 20, label: "Cell size", max: 60, min: 16, step: 2, type: "number" },
  strokeWidth: { default: 10, label: "Stroke width", max: 20, min: 3, step: 1, type: "number" },
  blankWeight: { default: 5, label: "Empty cells", max: 20, min: 0, step: 1, type: "number" },
  interval: {
    default: [1000, 5000],
    label: "Swap delay (ms)",
    min: 100,
    max: 10_000,
    step: 100,
    type: "range",
  },
} as const;

interface PreviewProps {
  background: string;
  blankWeight: number;
  cellSize: number;
  color: string;
  seed: number;
  interval: readonly [number, number];
  strokeWidth: number;
}

const Preview = ({
  background = controls.background.default,
  blankWeight = controls.blankWeight.default,
  cellSize = controls.cellSize.default,
  color = controls.color.default,
  seed = controls.seed.default,
  interval = controls.interval.default,
  strokeWidth = controls.strokeWidth.default,
}: Partial<PreviewProps>) => {
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const colors = useMemo(() => [color], [color]);

  useEffect(() => {
    const update = () => {
      setSize({ height: window.innerHeight, width: window.innerWidth });
    };

    update();
    window.addEventListener("resize", update);

    return () => {
      window.removeEventListener("resize", update);
    };
  }, []);

  return (
    <div className="h-full w-full" style={{ background }}>
      {size && (
        <BackgroundGlyphs
          width={size.width}
          height={size.height}
          cellSize={cellSize}
          strokeWidth={strokeWidth}
          colors={colors}
          seed={seed}
          minInterval={interval[0]}
          maxInterval={interval[1]}
          blankWeight={blankWeight}
        />
      )}
    </div>
  );
};

export default Preview;
