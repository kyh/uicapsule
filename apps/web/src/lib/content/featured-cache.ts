import { revalidateTag } from "next/cache.js";

/** The cache tag on everything built from the featured component list. */
export const FEATURED_CACHE_TAG = "featured-components";

/** Expires every cached read of the featured list, so the gallery reflects a change on its next request. */
export const revalidateFeatured = () => {
  revalidateTag(FEATURED_CACHE_TAG, { expire: 0 });
};
