import { Toggle } from "@repo/ui/components/toggle";

import type { Refinements } from "#/lib/search/use-search.ts";

export const SearchPalette = ({
  colors,
  options,
  toggleColor,
}: { options: string[] } & Pick<Refinements, "colors" | "toggleColor">) => (
  <>
    {options.map((color) => (
      <Toggle
        key={color}
        aria-label={`Filter by ${color}`}
        title={color}
        pressed={colors.includes(color)}
        onPressedChange={() => {
          toggleColor(color);
        }}
        variant="plain"
        className="group size-8 rounded-full p-0"
      >
        <span
          className="size-7 rounded-full border border-black/10 transition-transform dark:border-white/25 group-aria-pressed:ring-2 group-aria-pressed:ring-foreground group-aria-pressed:ring-offset-2 group-aria-pressed:ring-offset-popover group-hover:scale-110"
          style={{ backgroundColor: color }}
        />
      </Toggle>
    ))}
  </>
);
