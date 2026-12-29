import type { ComponentProps } from "react";
import { cn } from "cn";

import { bloomColors, smallSprite } from "./sprites";
import type { Bloom, Part } from "./sprites";

const partColor = (part: Part, bloom: Bloom) => {
  if (part === "stem" || part === "leaf") {
    return "#2E9E3A";
  }

  return part === "core" ? bloomColors[bloom].smallCore : bloomColors[bloom].petal;
};

interface OwnProps {
  bloom?: Bloom;
  leaf?: boolean;
  stem?: number;
}

type PixelBloomProps = Omit<ComponentProps<"svg">, keyof OwnProps> & OwnProps;

export const PixelBloom = ({
  bloom = "sunflower",
  className,
  leaf = false,
  stem = 4,
  ...props
}: PixelBloomProps) => {
  const sprite = smallSprite(stem, leaf);

  return (
    <svg
      data-slot="pixel-bloom"
      aria-hidden="true"
      viewBox={`0 0 ${sprite.width} ${sprite.height}`}
      className={cn("h-12 w-auto [shape-rendering:crispEdges]", className)}
      {...props}
    >
      {sprite.blocks.map(({ h, part, w, x, y }) => (
        <rect key={`${x}-${y}`} x={x} y={y} width={w} height={h} fill={partColor(part, bloom)} />
      ))}
    </svg>
  );
};
