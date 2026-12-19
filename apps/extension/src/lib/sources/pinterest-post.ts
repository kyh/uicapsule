import type { CapturedPost } from "@repo/contract/reference/captured-post";

import { documentMeta } from "./page-post.ts";

const PINTEREST_HOSTS = /(?:^|\.)pinterest\.com$/iu;

const PIN_PATH = /^\/pin\/(?<id>[\w-]{1,80})\/?/u;

const PIN_IMAGE = /^https:\/\/i\.pinimg\.com\/(?:\d+x\d*|originals)\//u;

const isPinterest = (host = location.hostname) => PINTEREST_HOSTS.test(host);

const pinUrl = (href: string) => {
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

const isPinImage = (element: Element): element is HTMLImageElement =>
  element instanceof HTMLImageElement && PIN_IMAGE.test(element.currentSrc || element.src);

const pinterestPost = (image: Element, url: string) => {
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

const area = (element: Element) => {
  const { height, width } = element.getBoundingClientRect();

  return width * height;
};

const largest = (images: Element[]) => {
  let best: Element | undefined;

  for (const image of images) {
    if (best === undefined || area(image) > area(best)) {
      best = image;
    }
  }

  return best;
};

/** The pin link an element sits in on Pinterest, or null off Pinterest and outside any pin. */
export const pinOf = (element: Element) =>
  isPinterest() ? element.closest("a[href*='/pin/']") : null;

/**
 * The pin a picked element belongs to, wherever in it the pick landed: the closest pin link in a
 * grid and its picture, or on a pin's own page the page's biggest pin picture. Null off Pinterest
 * or away from any pin.
 */
export const pinterestCapture = (element: Element | undefined) => {
  if (element === undefined || !isPinterest()) {
    return null;
  }

  const link = element.closest("a[href*='/pin/']");
  const url = pinUrl(link?.getAttribute("href") ?? location.href);
  const scope = link ?? document;

  const image = isPinImage(element)
    ? element
    : largest([...scope.querySelectorAll("img")].filter((item) => isPinImage(item)));

  return url === null || image === undefined ? null : pinterestPost(image, url);
};
