import { previewLink } from "../link-preview.ts";
import type { PublicFetch } from "../link-preview.ts";
import type { LinkSource, SourceMedia } from "./source.ts";

const isAvatar = (url: string) => /\/profile_images\//u.test(url);

/**
 * Any public page, read from its `<meta>` tags and `<title>`: title, description, author, and its
 * `og:video` (with `og:image` as its still) or else its `og:image`, never an avatar. The fallback
 * for a link no other source claims, and for one whose own source can't be read.
 */
export const pageSource = {
  matches: (url) => url.protocol === "https:" || url.protocol === "http:",
  name: "page",
  read: async (url: URL, options?: PublicFetch) => {
    const preview = await previewLink(url.href, options);
    const image = preview.image !== null && !isAvatar(preview.image) ? preview.image : null;

    let media: SourceMedia[] = [];

    if (preview.video !== null) {
      media = [
        { height: null, kind: "video", poster: image, sources: [preview.video], width: null },
      ];
    } else if (image !== null) {
      media = [{ height: null, kind: "image", poster: null, sources: [image], width: null }];
    }

    return {
      author: preview.author,
      media,
      source: "page",
      text: preview.description,
      title: preview.title,
      url: preview.url,
    };
  },
} satisfies LinkSource;
