import type { CapturedPost } from "@repo/contract/reference/captured-post";

const META_KEYS = /^(?:og:|twitter:|article:|description$|author$|keywords$|theme-color$)/u;

const MAX_META = 40;

const isWeb = (url: string) => url.length <= 2000 && /^https?:\/\//u.test(url) && URL.canParse(url);

/** A page's own tags, by name, as many as a captured post keeps. */
export const metaRecord = (entries: [string, string][]) => {
  const meta: Record<string, string> = {};

  for (const [key, value] of entries) {
    const name = key.trim().toLowerCase();

    if (
      name.length <= 64 &&
      META_KEYS.test(name) &&
      !Object.hasOwn(meta, name) &&
      value.trim() !== "" &&
      Object.keys(meta).length < MAX_META
    ) {
      meta[name] = value.trim().slice(0, 1000);
    }
  }

  return meta;
};

const authorOf = (meta: Record<string, string>) => {
  const handle = (meta["twitter:creator"] ?? "").replace(/^@/u, "");
  const name = meta.author ?? (handle === "" ? "" : `@${handle}`);
  const articleAuthor = meta["article:author"] ?? "";
  const handleUrl = handle === "" ? "" : `https://x.com/${handle}`;

  return name === ""
    ? null
    : {
        name: name.slice(0, 80),
        url: isWeb(articleAuthor) && articleAuthor.length <= 500 ? articleAuthor : handleUrl,
      };
};

/**
 * What any page says about itself, from its tags: title, description, author, published time, and
 * its `og:video` (with `og:image` as its still) or else its `og:image`.
 */
export const metaPost = (meta: Record<string, string>, title: string, url: string) => {
  const image = meta["og:image"] ?? meta["twitter:image"] ?? "";
  const video = meta["og:video:secure_url"] ?? meta["og:video"] ?? "";

  let media: CapturedPost["media"] = [];

  if (isWeb(video)) {
    media = [{ kind: "video", poster: isWeb(image) ? image : null, sources: [video] }];
  } else if (isWeb(image)) {
    media = [{ kind: "image", poster: null, sources: [image] }];
  }

  return {
    author: authorOf(meta),
    media,
    meta,
    publishedAt: meta["article:published_time"]?.slice(0, 40) ?? null,
    site: "page",
    text: (meta["og:description"] ?? meta.description ?? "").slice(0, 4000),
    title: (meta["og:title"] ?? title).trim().slice(0, 200),
    url,
  } satisfies CapturedPost;
};

/** The page's own tags, read off the document. */
export const documentMeta = () =>
  metaRecord(
    [...document.querySelectorAll("meta[content]")].map((element) => [
      element.getAttribute("property") ?? element.getAttribute("name") ?? "",
      element.getAttribute("content") ?? "",
    ]),
  );

/** Any page, as its tags describe it. */
export const pagePost = () => {
  const canonical = document.querySelector('link[rel="canonical"]')?.getAttribute("href") ?? "";

  return metaPost(documentMeta(), document.title, isWeb(canonical) ? canonical : location.href);
};
