import type { CapturedPost } from "@repo/contract/reference/captured-post";

import type { SourcePost } from "./source.ts";

/** A post the extension captured off the page, in the shape every source reads into. */
export const fromCaptured = (post: CapturedPost) =>
  ({
    author: post.author,
    media: post.media.map((media) => ({ ...media, height: null, width: null })),
    source: post.site,
    text: post.text,
    title: post.title,
    url: post.url,
  }) satisfies SourcePost;

/** A post a source read on the server, kept with the reference the way a captured one is. */
export const toCaptured = (post: SourcePost) =>
  ({
    author: post.author,
    media: post.media.map(({ kind, poster, sources }) => ({ kind, poster, sources })),
    meta: {},
    publishedAt: null,
    site: post.source,
    text: post.text.slice(0, 4000),
    title: post.title.slice(0, 200),
    url: post.url,
  }) satisfies CapturedPost;
