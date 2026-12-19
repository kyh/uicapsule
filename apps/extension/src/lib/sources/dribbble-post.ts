import type { CapturedPost } from "@repo/contract/reference/captured-post";

import { documentMeta } from "./page-post.ts";

const DRIBBBLE_HOSTS = /^(?:www\.)?dribbble\.com$/iu;

const SHOT_PATH = /^\/shots\/(?<id>\d{1,20})(?:-[\w-]*)?\/?$/u;

const isWeb = (url: string) => /^https?:\/\//u.test(url);

/** A shot's own address, `https://dribbble.com/shots/<id>`, or null off a shot's page. */
export const shotUrl = (href: string) => {
  try {
    const url = new URL(href);
    const match = DRIBBBLE_HOSTS.test(url.hostname) ? SHOT_PATH.exec(url.pathname) : null;

    return match?.groups === undefined ? null : `https://dribbble.com/shots/${match.groups.id}`;
  } catch {
    return null;
  }
};

const original = (src: string) => src.split("?")[0] ?? src;

const mediaOf = (meta: Record<string, string>) => {
  const media: CapturedPost["media"] = [];
  const seen = new Set<string>();

  for (const element of document.querySelectorAll(
    ".block-media-wrapper img, .block-media-wrapper video",
  )) {
    if (element instanceof HTMLVideoElement) {
      const src =
        [element.currentSrc, element.src, element.querySelector("source")?.src ?? ""].find(
          (candidate) => candidate !== "",
        ) ?? "";

      if (isWeb(src) && !seen.has(src)) {
        seen.add(src);
        media.push({
          kind: "video",
          poster: isWeb(element.poster) ? element.poster : null,
          sources: [src],
        });
      }
    } else if (element instanceof HTMLImageElement) {
      const src = original(element.dataset.src ?? (element.currentSrc || element.src));

      if (isWeb(src) && !seen.has(src)) {
        seen.add(src);
        media.push({ kind: "image", poster: null, sources: [src] });
      }
    }
  }

  const image = meta["og:image:secure_url"] ?? meta["og:image"] ?? "";

  if (media.length === 0 && isWeb(image)) {
    media.push({ kind: "image", poster: null, sources: [image] });
  }

  return media.slice(0, 8);
};

const authorOf = (meta: Record<string, string>) => {
  const name = /\bby (?<name>.+)$/u.exec(meta["og:image:alt"] ?? "")?.groups?.name?.trim() ?? "";
  const handle = (meta["twitter:data1"] ?? "").replace(/^@/u, "");

  if (name === "" && handle === "") {
    return null;
  }

  return {
    name: (name || `@${handle}`).slice(0, 80),
    url: /^[\w-]{1,40}$/u.test(handle) ? `https://dribbble.com/${handle}` : "",
  };
};

/**
 * A shot on Dribbble, read off its page: every image and video in it at full size, its title, its
 * description and who made it. Null off a shot's page.
 */
export const dribbblePost = () => {
  const url = shotUrl(location.href);

  if (url === null) {
    return null;
  }

  const meta = documentMeta();

  return {
    author: authorOf(meta),
    media: mediaOf(meta),
    meta,
    publishedAt: null,
    site: "dribbble",
    text: (meta["og:description"] ?? meta.description ?? "").slice(0, 4000),
    title: (meta["og:title"] ?? document.title).trim().slice(0, 200),
    url,
  } satisfies CapturedPost;
};
