import Image from "next/image";
import Link from "next/link";
import { BoxIcon } from "lucide-react";
import { Toggle } from "@repo/ui/components/toggle";

import { tagLabel } from "#/lib/content/content-categories.ts";
import type { SearchEntry } from "#/lib/content/content-data.ts";
import type { Refinements } from "#/lib/search/use-search.ts";

import { SearchPalette } from "./search-palette.tsx";

export const SearchResultCard = ({
  entry,
  filters,
  close,
}: {
  entry: SearchEntry;
  filters: Refinements;
  close: () => void;
}) => (
  <article className="min-w-0">
    <Link
      data-result
      href={`/ui/${entry.slug}`}
      onNavigate={close}
      className="group block rounded-lg focus-visible:ring-2"
    >
      <div className="bg-muted relative grid aspect-[4/3] place-items-center overflow-hidden rounded-lg border">
        {entry.preview === undefined ? (
          <BoxIcon className="text-muted-foreground size-6" />
        ) : (
          <Image
            alt=""
            src={entry.preview}
            fill
            unoptimized
            className="object-cover motion-safe:transition-transform motion-safe:duration-300 group-hover:scale-105"
          />
        )}
      </div>
      <h3 className="mt-2 truncate text-sm font-medium">{entry.name}</h3>
    </Link>
    <div className="text-muted-foreground mt-0.5 flex flex-wrap gap-x-2 text-xs">
      {entry.tags.slice(0, 3).map((tag) => (
        <Toggle
          key={tag}
          className="hover:text-foreground hover:underline aria-pressed:underline"
          pressed={filters.tags.includes(tag)}
          onPressedChange={() => {
            filters.toggleTag(tag);
          }}
        >
          {tagLabel(tag)}
        </Toggle>
      ))}
    </div>
    {entry.colors && <SearchPalette {...filters} options={entry.colors} />}
  </article>
);
