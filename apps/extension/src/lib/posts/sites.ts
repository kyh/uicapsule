import type { CapturedPost } from "@repo/contract/reference/captured-post";
import { capturedPostSchema } from "@repo/contract/reference/captured-post";

import { dribbblePost, shotUrl } from "../sources/dribbble-post.ts";
import { isPinImage, isPinterest, pinUrl, pinterestPost } from "../sources/pinterest-post.ts";
import { xPost } from "../sources/x-post.ts";

/**
 * A post the save button can sit on: the media it sits over, the post's own address, and what the
 * page says about it, read when it is saved (the page may have changed since the hover).
 */
export interface PostTarget {
  media: Element[];
  read: () => CapturedPost | null;
  url: string;
}

const X_HOSTS = /^(?:www\.|mobile\.)?(?:x|twitter)\.com$/iu;

const X_MEDIA = "[data-testid='tweetPhoto'], [data-testid='videoPlayer']";

const MIN_PIN_SIDE = 120;

const MIN_CLOSEUP_SIDE = 280;

const checked = (post: CapturedPost | null) => {
  const parsed = capturedPostSchema.safeParse(post);

  return parsed.success ? parsed.data : null;
};

const xTarget = (element: Element) => {
  const article = element.closest("article[data-testid='tweet']");

  if (article === null) {
    return null;
  }

  const media = [...article.querySelectorAll(X_MEDIA)].filter(
    (item) =>
      item.closest("article[data-testid='tweet']") === article &&
      item.closest("div[role='link']") === null,
  );

  const [first] = media;
  const url = first === undefined ? undefined : xPost(first)?.url;

  return first === undefined || url === undefined
    ? null
    : ({ media, read: () => checked(xPost(first)), url } satisfies PostTarget);
};

const pinImageIn = (element: Element) => {
  if (isPinImage(element)) {
    return element;
  }

  const images = [
    ...(element.closest("a, [data-grid-item], div") ?? element).querySelectorAll("img"),
  ];

  return images.find((image) => isPinImage(image));
};

const pinterestTarget = (element: Element) => {
  const link = element.closest("a[href*='/pin/']");
  const image = pinImageIn(link ?? element);

  if (image === undefined) {
    return null;
  }

  const { height, width } = image.getBoundingClientRect();
  const inGrid = link !== null && Math.min(width, height) >= MIN_PIN_SIDE;
  const closeup = link === null && Math.min(width, height) >= MIN_CLOSEUP_SIDE;
  const url = pinUrl(inGrid && link !== null ? (link.getAttribute("href") ?? "") : location.href);

  return (inGrid || closeup) && url !== null
    ? ({ media: [image], read: () => checked(pinterestPost(image, url)), url } satisfies PostTarget)
    : null;
};

/** The post under an element on a site whose posts the save button sits on, or null. */
export const postAt = (element: Element) => {
  if (X_HOSTS.test(location.hostname)) {
    return xTarget(element);
  }

  if (isPinterest()) {
    return pinterestTarget(element);
  }

  return null;
};

/** Whether the save button sits on this site's posts: X and Pinterest, where the script runs. */
export const hasPostButtons = () => X_HOSTS.test(location.hostname) || isPinterest();

/** Whether a page is a Dribbble shot, which the toolbar icon saves in one click. */
export const isDribbbleShot = (href: string) => shotUrl(href) !== null;

/** The post a page is about, for the toolbar icon: a Dribbble shot. */
export const pagePostTarget = () => {
  const url = shotUrl(location.href);

  return url === null
    ? null
    : ({
        media: [...document.querySelectorAll(".block-media-wrapper")].slice(0, 1),
        read: () => checked(dribbblePost()),
        url,
      } satisfies PostTarget);
};

/** A pin the picked element shows, read for a capture taken on Pinterest. */
export const pinterestCapture = (element: Element | undefined) => {
  if (element === undefined || !isPinterest()) {
    return null;
  }

  const target = pinterestTarget(element);

  return target === null ? null : target.read();
};
