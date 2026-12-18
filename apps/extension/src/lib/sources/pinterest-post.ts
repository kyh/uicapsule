import type { CapturedPost } from "@repo/contract/reference/captured-post";

import { documentMeta } from "./page-post.ts";

const PINTEREST_HOSTS = /(?:^|\.)pinterest\.com$/iu;

const PIN_PATH = /^\/pin\/(?<id>[\w-]{1,80})\/?/u;

const PIN_IMAGE = /^https:\/\/i\.pinimg\.com\/(?:\d+x\d*|originals)\//u;

/** Whether this page is on Pinterest. */
export const isPinterest = (host = location.hostname) => PINTEREST_HOSTS.test(host);

/** A pin's own address, `https://www.pinterest.com/pin/<id>/`, from any link into it. */
export const pinUrl = (href: string) => {
  try {
    const url = new URL(href, location.href);
    const match = isPinterest(url.hostname) ? PIN_PATH.exec(url.pathname) : null;

    return match?.groups === undefined ? null : `https://www.pinterest.com/pin/${match.groups.id}/`;
  } catch {
    return null;
  }
};

/** A pin image's renditions best first: Pinterest serves every size of one image by its path. */
export const pinImageSources = (src: string) => {
  if (!PIN_IMAGE.test(src)) {
    return [src];
  }

  const at = (size: string) => src.replace(/\/(?:\d+x\d*|originals)\//u, `/${size}/`);

  return [...new Set([at("originals"), at("1200x"), at("736x")])];
};

/** Whether an element is a pin's picture: an image off Pinterest's image host. */
export const isPinImage = (element: Element): element is HTMLImageElement =>
  element instanceof HTMLImageElement && PIN_IMAGE.test(element.currentSrc || element.src);

/**
 * A pin, read off the page as it shows: its image at its largest size (a video pin's still, since
 * Pinterest streams the video itself), what its image says it shows, and its address. Null when
 * the image isn't a pin's.
 */
export const pinterestPost = (image: Element, url: string) => {
  if (!isPinImage(image)) {
    return null;
  }

  const title = image.alt.replace(/^This (?:may contain|contains): /u, "").trim();

  return {
    author: null,
    media: [
      { kind: "image", poster: null, sources: pinImageSources(image.currentSrc || image.src) },
    ],
    meta: pinUrl(location.href) === url ? documentMeta() : {},
    publishedAt: null,
    site: "pinterest",
    text: title.slice(0, 4000),
    title: (title || "A pin on Pinterest").slice(0, 200),
    url,
  } satisfies CapturedPost;
};
