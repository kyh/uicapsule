import {
  REFERENCE_HTML_MAX,
  REFERENCE_SELECTOR_MAX,
} from "@repo/contract/reference/reference-schema";
import { selectorFor as uniqueSelector } from "@repo/inspector/element";

const TRUNCATED = "\n<!-- truncated -->";

/** A CSS selector that matches only `element`, cut to the request's limit. */
export const selectorFor = (element: Element) =>
  uniqueSelector(element).slice(0, REFERENCE_SELECTOR_MAX);

/** The element's markup without scripts, whitespace runs collapsed, cut to the request's limit. */
export const htmlFor = (element: Element) => {
  const clone = element.cloneNode(true);

  if (!(clone instanceof Element)) {
    return "";
  }

  for (const node of clone.querySelectorAll("script, noscript, template")) {
    node.remove();
  }

  const html = clone.outerHTML.replaceAll(/\s{2,}/gu, " ").trim();

  return html.length > REFERENCE_HTML_MAX
    ? html.slice(0, REFERENCE_HTML_MAX - TRUNCATED.length) + TRUNCATED
    : html;
};

/** The video a pick means: the element itself, or the only video inside it. */
export const videoFor = (element: Element) => {
  if (element instanceof HTMLVideoElement) {
    return element;
  }

  const videos = element.querySelectorAll("video");

  return videos.length === 1 ? videos[0] : undefined;
};

export const videoSource = (video: HTMLVideoElement) => {
  const src =
    [video.currentSrc, video.src, video.querySelector("source")?.src].find(
      (candidate) => candidate !== undefined && candidate !== "",
    ) ?? "";

  return {
    kind: src.startsWith("http:") || src.startsWith("https:") ? "file" : "stream",
    src,
  } as const;
};
