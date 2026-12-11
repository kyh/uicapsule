import { capturedPostSchema } from "@repo/contract/reference/captured-post";

import { pagePost } from "./page-post.ts";
import { xPost } from "./x-post.ts";

/**
 * What the page a capture was taken on says, read off the live page: a site's post when a reader
 * here knows the site (X first), else the page's own tags. Add a site with a reader beside `xPost`
 * that returns null off its own pages. Whatever a page holds, a capture that doesn't fit the
 * contract is left out rather than stopping the save.
 */
export const capturePost = (element: Element | undefined) => {
  const parsed = capturedPostSchema.safeParse(xPost(element) ?? pagePost());

  return parsed.success ? parsed.data : undefined;
};
