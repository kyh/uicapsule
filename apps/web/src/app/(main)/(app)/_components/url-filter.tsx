"use client";

import { useEffect } from "react";
import type { Dispatch, SetStateAction } from "react";
import { useSearchParams } from "next/navigation";

import { galleryParams, parseGalleryFilter } from "#/lib/references/gallery-filters.ts";
import type { GalleryFilter } from "#/lib/references/gallery-filters.ts";

const sameFilter = (a: GalleryFilter, b: GalleryFilter) =>
  galleryParams(a).toString() === galleryParams(b).toString();

/** Hands `onChange` the filter in the address, now and as it changes. Suspends, so it is a leaf in a `Suspense` of its own. */
export const UrlFilter = ({ onChange }: { onChange: Dispatch<SetStateAction<GalleryFilter>> }) => {
  const searchParams = useSearchParams();
  const query = searchParams.toString();
  useEffect(() => {
    const params = new URLSearchParams(query);
    const next = parseGalleryFilter((key) => params.get(key));
    onChange((current) => (sameFilter(current, next) ? current : next));
  }, [query, onChange]);

  return null;
};
