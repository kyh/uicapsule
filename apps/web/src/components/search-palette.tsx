import { Toggle } from "@repo/ui/components/toggle";

import type { Refinements } from "#/lib/search/use-search.ts";

export const SearchPalette = ({
  colors,
  options,
  toggleColor,
}: { options: string[] } & Pick<Refinements, "colors" | "toggleColor">) => (
  <div className="flex flex-wrap items-center gap-2">
    {options.map((color) => (
      <Toggle
        key={color}
        aria-label={`Filter by ${color}`}
        title={color}
        pressed={colors.includes(color)}
        onPressedChange={() => {
          toggleColor(color);
        }}
        className="group grid size-9 place-items-center rounded-full focus-visible:ring-2"
      >
        <span
          className="size-8 rounded-full border border-black/10 transition-transform dark:border-white/25 group-aria-pressed:ring-2 group-aria-pressed:ring-foreground group-aria-pressed:ring-offset-2 group-aria-pressed:ring-offset-popover group-hover:scale-110"
          style={{ backgroundColor: color }}
        />
      </Toggle>
    ))}
  </div>
);
