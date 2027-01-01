import type { ComponentProps } from "react";
import { PlayIcon as PlayGlyph } from "lucide-react";

import { cn } from "cn";

/**
 * A play triangle that looks centered where its box is. The glyph's weight sits 4.2% of its size
 * left of the box's center, filled or outlined, as measured from its painted pixels.
 */
export const PlayIcon = ({ className, ...props }: ComponentProps<typeof PlayGlyph>) => (
  <PlayGlyph className={cn("translate-x-[4.2%]", className)} {...props} />
);
