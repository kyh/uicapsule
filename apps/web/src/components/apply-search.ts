import { useRouter } from "next/navigation";

import {
  galleryParams,
  includedTags,
  parseGalleryFilter,
  searchOf,
  withSearch,
} from "#/lib/references/gallery-filters.ts";
import type { SearchMode } from "#/lib/references/gallery-filters.ts";
import { readScreenshot, storeScreenshot } from "#/lib/search/use-search.ts";

/** The id of the gallery's toolbar and grid. An applied search lands on it, past the hero. */
export const GALLERY_ID = "gallery";

const homeFilter = () => {
  const params = new URLSearchParams(
    window.location.pathname === "/" ? window.location.search : "",
  );

  return parseGalleryFilter((key) => params.get(key));
};

/** The search the gallery shows now, with its screenshot as an image; empty away from the home page. */
export const currentSearch = () => {
  const filter = homeFilter();
  const search = searchOf(filter);

  return {
    colors: search.colors,
    image: readScreenshot(search.image),
    query: search.query,
    tags: includedTags(filter),
  };
};

/** Runs a search on the home page's gallery and scrolls to what it finds. */
export const useApplySearch = () => {
  const router = useRouter();

  return ({ image, query, ...search }: ReturnType<typeof currentSearch> & { mode: SearchMode }) => {
    const next = withSearch(homeFilter(), {
      ...search,
      image: storeScreenshot(image),
      query: query.replaceAll(/\s+/gu, " ").trim(),
    });

    const params = galleryParams(next).toString();
    const href = params ? `/?${params}#${GALLERY_ID}` : "/";
    const { hash, pathname, search: shown } = window.location;

    if (params && `${pathname}${shown}${hash}` === href) {
      document.querySelector(`#${GALLERY_ID}`)?.scrollIntoView();
    } else {
      router.push(href);
    }
  };
};
