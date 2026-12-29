import { ButtonPrimitive } from "@repo/ui/components/button";

import { CoverMedia } from "./cover-media.tsx";

import type { GalleryEntry } from "./gallery-schema.ts";

const GalleryCard = ({
  entry,
  index,
  onOpen,
}: {
  entry: GalleryEntry;
  index: number;
  onOpen: (entry: GalleryEntry) => void;
}) => (
  <ButtonPrimitive
    className="bg-background group flex shadow-[0_0_0_1px_var(--color-border)] flex-col justify-between gap-3 p-3 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset"
    onClick={() => {
      onOpen(entry);
    }}
  >
    <CoverMedia className="group-first:sm:aspect-auto group-first:sm:flex-1" cover={entry.cover} />
    <span className="flex justify-between gap-2 font-mono text-xs uppercase">
      <span className="truncate">{entry.name}</span>
      <span className="text-muted-foreground group-hover:text-primary shrink-0 transition">
        {entry.kind === "reference" ? "Reference" : String(index + 1).padStart(3, "0")}
      </span>
    </span>
  </ButtonPrimitive>
);

/** The site's gallery grid: hairline gaps, the first card featured at twice the size. */
export const GalleryGrid = ({
  entries,
  onOpen,
}: {
  entries: GalleryEntry[];
  onOpen: (entry: GalleryEntry) => void;
}) => (
  <div className="grid grid-cols-1 gap-px overflow-hidden sm:grid-cols-3 sm:[&>*:first-child]:col-span-2 sm:[&>*:first-child]:row-span-2">
    {entries.map((entry, index) => (
      <GalleryCard key={`${entry.kind}:${entry.id}`} entry={entry} index={index} onOpen={onOpen} />
    ))}
  </div>
);
