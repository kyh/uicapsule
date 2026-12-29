import type { ComponentProps } from "react";
import { cn } from "cn";

interface SignGlyphProps {
  /** SVG path on a 100 unit grid, filled even-odd. */
  mark: string;
}

export const SignGlyph = ({
  className,
  mark,
  ...props
}: SignGlyphProps & Omit<ComponentProps<"svg">, keyof SignGlyphProps>) => (
  <svg
    aria-hidden="true"
    data-slot="sign-glyph"
    className={cn("size-4 shrink-0 fill-current", className)}
    viewBox="0 0 100 100"
    {...props}
  >
    <path d={mark} fillRule="evenodd" />
  </svg>
);
