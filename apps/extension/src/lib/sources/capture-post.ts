import { pagePost } from "./page-post.ts";
import { xPost } from "./x-post.ts";

/**
 * What the page a capture was taken on says, read off the live page: a site's post when a reader
 * here knows the site (X first), else the page's own tags. Add a site with a reader beside `xPost`
 * that returns null off its own pages.
 */
export const capturePost = (element: Element | undefined) => xPost(element) ?? pagePost();
