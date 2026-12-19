import type { CapturedPost } from "@repo/contract/reference/captured-post";

import { documentMeta } from "./page-post.ts";

const X_HOSTS = /^(?:www\.|mobile\.)?(?:x|twitter)\.com$/iu;

const STATUS_PATH = /^\/(?<handle>\w{1,15})\/status\/(?<id>\d{1,20})/u;

/** A post's own address, `https://x.com/<handle>/status/<id>`, from any link into it. */
export const statusUrl = (href: string) => {
  try {
    const url = new URL(href);
    const match = X_HOSTS.test(url.hostname) ? STATUS_PATH.exec(url.pathname) : null;

    return match?.groups === undefined
      ? null
      : `https://x.com/${match.groups.handle}/status/${match.groups.id}`;
  } catch {
    return null;
  }
};

/** A photo's renditions best first: X serves any size of one image by its `name` parameter. */
export const photoSources = (src: string) => {
  try {
    const url = new URL(src);

    if (url.hostname !== "pbs.twimg.com" || !url.pathname.startsWith("/media/")) {
      return [src];
    }

    return ["orig", "large"].map((name) => {
      url.searchParams.set("name", name);

      return url.href;
    });
  } catch {
    return [];
  }
};

const textOf: (node: Node) => string = (node) => {
  if (node instanceof HTMLImageElement) {
    return node.alt;
  }

  if (node.nodeType === Node.TEXT_NODE) {
    return node.textContent ?? "";
  }

  return [...node.childNodes].map(textOf).join("");
};

const isWeb = (url: string) => /^https?:\/\//u.test(url);

const statusOf = (article: Element) => {
  const link = article.querySelector("a[href*='/status/'] time")?.closest("a");

  return link instanceof HTMLAnchorElement ? statusUrl(link.href) : null;
};

const articleFor = (element: Element | undefined) => {
  const own = element?.closest("article[data-testid='tweet']");

  if (own) {
    return own;
  }

  const page = statusUrl(location.href);
  const articles = [...document.querySelectorAll("article[data-testid='tweet']")];

  return page === null
    ? undefined
    : (articles.find((article) => statusOf(article) === page) ?? articles[0]);
};

const authorOf = (article: Element) => {
  const block = article.querySelector("[data-testid='User-Name']");
  const link = block?.querySelector("a[href^='/']");
  const name = link?.textContent.trim() ?? "";
  const handle = link?.getAttribute("href")?.slice(1).split("/")[0] ?? "";

  return name === ""
    ? null
    : { name: name.slice(0, 80), url: handle === "" ? "" : `https://x.com/${handle}` };
};

const mediaOf = (article: Element) => {
  const media: CapturedPost["media"] = [];
  const seen = new Set<string>();

  for (const element of article.querySelectorAll("[data-testid='tweetPhoto'] img, video")) {
    if (element instanceof HTMLImageElement && !seen.has(element.src)) {
      seen.add(element.src);
      media.push({ kind: "image", poster: null, sources: photoSources(element.src) });
    } else if (element instanceof HTMLVideoElement) {
      const src = element.currentSrc || element.src;

      media.push({
        kind: "video",
        poster: isWeb(element.poster) ? element.poster : null,
        sources: isWeb(src) ? [src] : [],
      });
    }
  }

  return media.slice(0, 8);
};

/** The tweet an element sits in on X, or null off X and outside any tweet. */
export const tweetOf = (element: Element) =>
  X_HOSTS.test(location.hostname) ? element.closest("article[data-testid='tweet']") : null;

/**
 * A post on X, read off the page as it shows to the signed-in user: the post the picked element is
 * in, or on a post's own page, that post. Its text, author, time and every photo (at its original
 * size) and video (a GIF's mp4; a video's still, since X streams the video itself). Null anywhere
 * else, so the page's tags are read instead.
 */
export const xPost = (element: Element | undefined) => {
  if (!X_HOSTS.test(location.hostname)) {
    return null;
  }

  const article = articleFor(element);

  if (article === undefined) {
    return null;
  }

  const url = statusOf(article) ?? statusUrl(location.href);

  if (url === null) {
    return null;
  }

  const textBlock = article.querySelector("[data-testid='tweetText']");
  const text = textBlock === null ? "" : textOf(textBlock).trim();
  const author = authorOf(article);
  const [firstLine = ""] = text.split("\n");

  return {
    author,
    media: mediaOf(article),
    meta: documentMeta(),
    publishedAt:
      article.querySelector("time[datetime]")?.getAttribute("datetime")?.slice(0, 40) ?? null,
    site: "x",
    text: text.slice(0, 4000),
    title: (firstLine.trim() || `${author?.name ?? "A post"} on X`).slice(0, 200),
    url,
  } satisfies CapturedPost;
};
