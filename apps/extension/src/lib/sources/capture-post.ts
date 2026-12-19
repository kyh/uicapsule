import { capturedPostSchema } from "@repo/contract/reference/captured-post";
import type { CapturedPost } from "@repo/contract/reference/captured-post";

import { dribbblePost } from "./dribbble-post.ts";
import { pagePost } from "./page-post.ts";
import { pinOf, pinterestCapture } from "./pinterest-post.ts";
import { tweetOf, xPost } from "./x-post.ts";

const checked = (post: CapturedPost | null) => {
  const parsed = capturedPostSchema.safeParse(post);

  return parsed.success ? parsed.data : undefined;
};

/**
 * The post a picked element belongs to on a site a reader here knows, wherever in it the pick
 * landed (each reader takes the closest post): a tweet, a pin, a Dribbble shot. A capture of one
 * is a save of that post. Add a site with a reader beside `xPost` that returns null off its own
 * pages.
 */
export const sitePost = (element: Element | undefined) =>
  checked(xPost(element) ?? pinterestCapture(element) ?? dribbblePost());

/**
 * The whole post an element sits in (a tweet, a pin in a grid), so a pick anywhere in one picks
 * the post; any other element is itself.
 */
export const postElement = (element: Element) => tweetOf(element) ?? pinOf(element) ?? element;

/** Whether an element is a whole post, as `postElement` picks it. */
export const isPostElement = (element: Element) =>
  tweetOf(element) === element || pinOf(element) === element;

/**
 * What the page a capture was taken on says, read off the live page: the post it belongs to
 * (`sitePost`), else the page's own tags. A capture that doesn't fit the contract is left out
 * rather than stopping the save.
 */
export const capturePost = (element: Element | undefined) =>
  sitePost(element) ?? checked(pagePost());
