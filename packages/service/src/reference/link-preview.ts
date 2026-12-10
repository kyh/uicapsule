import {
  REFERENCE_MAX_FILE_BYTES,
  referenceExtension,
  referenceFileKind,
} from "@repo/contract/reference/reference-schema";
import type { LinkPreview } from "@repo/contract/reference/reference-contract";
import { lookup as dnsLookup } from "node:dns/promises";
import { BlockList, isIP } from "node:net";

const USER_AGENT = "Mozilla/5.0 (compatible; UICapsuleBot/1.0; +https://www.uicapsule.com)";
const MAX_REDIRECTS = 4;
const PAGE_MAX_BYTES = 1024 * 1024;
const TIMEOUT_MS = 8000;

const blocked = new BlockList();

for (const [address, prefix] of [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.0.2.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["198.51.100.0", 24],
  ["203.0.113.0", 24],
  ["224.0.0.0", 3],
] satisfies [string, number][]) {
  blocked.addSubnet(address, prefix, "ipv4");
}

for (const [address, prefix] of [
  ["::", 128],
  ["::1", 128],
  ["64:ff9b::", 96],
  ["100::", 64],
  ["2001:db8::", 32],
  ["fc00::", 7],
  ["fe80::", 10],
  ["ff00::", 8],
] satisfies [string, number][]) {
  blocked.addSubnet(address, prefix, "ipv6");
}

/** Whether an address is on the public internet: not loopback, private, link-local, reserved or multicast. */
export const isPublicAddress = (address: string) => {
  const family = isIP(address);

  if (family === 4) {
    return !blocked.check(address, "ipv4");
  }

  if (family !== 6) {
    return false;
  }

  const mapped = /^::ffff:(?<v4>\d+\.\d+\.\d+\.\d+)$/iu.exec(address)?.groups?.v4;

  return mapped === undefined ? !blocked.check(address, "ipv6") : !blocked.check(mapped, "ipv4");
};

type Lookup = (hostname: string) => Promise<{ address: string }[]>;

/** What reading a public URL needs: `send` to request it and `lookup` to resolve its host. */
export interface PublicFetch {
  lookup?: Lookup;
  send?: typeof fetch;
}

const defaultLookup: Lookup = async (hostname) => await dnsLookup(hostname, { all: true });

const refuse = (message: string) => new Error(message);

const checkUrl = async (url: URL, lookup: Lookup) => {
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw refuse("Only http and https links can be read");
  }

  if (url.username || url.password || (url.port && url.port !== "80" && url.port !== "443")) {
    throw refuse("This link can't be read");
  }

  const host = url.hostname.replaceAll(/^\[|\]$/gu, "");
  const addresses = isIP(host) === 0 ? await lookup(host) : [{ address: host }];

  if (addresses.length === 0 || !addresses.every(({ address }) => isPublicAddress(address))) {
    throw refuse("This link doesn't point to a public site");
  }
};

const readCapped = async (response: Response, limit: number) => {
  if (Number(response.headers.get("content-length") ?? 0) > limit) {
    await response.body?.cancel();

    return null;
  }

  if (!response.body) {
    return Buffer.alloc(0);
  }

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];

  const drain: (size: number) => Promise<boolean> = async (size) => {
    const chunk: { done: boolean; value?: unknown } = await reader.read();

    if (chunk.done) {
      return true;
    }

    const { value } = chunk;

    if (!(value instanceof Uint8Array)) {
      throw new TypeError("The response body is not a byte stream");
    }

    const total = size + value.byteLength;

    if (total > limit) {
      await reader.cancel();

      return false;
    }

    chunks.push(value);

    return await drain(total);
  };

  return (await drain(0)) ? Buffer.concat(chunks) : null;
};

/**
 * Reads a URL on the public internet, up to `limit` bytes: every hop, redirects included, must
 * resolve only to public addresses, so a saved link can't reach the server's own network.
 */
export const fetchPublic = async (
  href: string,
  { accept, limit, timeoutMs = TIMEOUT_MS }: { accept: string; limit: number; timeoutMs?: number },
  { lookup = defaultLookup, send = fetch }: PublicFetch = {},
) => {
  const signal = AbortSignal.timeout(timeoutMs);

  const hop: (url: URL, left: number) => Promise<Response & { finalUrl: URL }> = async (
    url,
    left,
  ) => {
    await checkUrl(url, lookup);

    const response = await send(url, {
      headers: { accept, "user-agent": USER_AGENT },
      redirect: "manual",
      signal,
    });

    const location = response.headers.get("location");

    if (response.status >= 300 && response.status < 400 && location !== null) {
      await response.body?.cancel();

      if (left === 0) {
        throw refuse("This link redirects too many times");
      }

      return await hop(new URL(location, url), left - 1);
    }

    return Object.assign(response, { finalUrl: url });
  };

  const response = await hop(new URL(href), MAX_REDIRECTS);

  if (!response.ok) {
    await response.body?.cancel();
    throw refuse(`The page answered ${response.status}`);
  }

  const body = await readCapped(response, limit);

  if (body === null) {
    throw refuse("This file is too large");
  }

  return {
    body,
    contentType: response.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() ?? "",
    url: response.finalUrl,
  };
};

const ENTITIES = new Map([
  ["amp", "&"],
  ["apos", "'"],
  ["gt", ">"],
  ["lt", "<"],
  ["nbsp", " "],
  ["quot", '"'],
]);

const decodeEntities = (text: string) =>
  text.replaceAll(/&(?<name>#x[\da-f]+|#\d+|[a-z]+);/giu, (whole, name: string) => {
    if (name.startsWith("#x") || name.startsWith("#X")) {
      return String.fromCodePoint(Number.parseInt(name.slice(2), 16));
    }

    if (name.startsWith("#")) {
      return String.fromCodePoint(Math.trunc(Number(name.slice(1))));
    }

    return ENTITIES.get(name.toLowerCase()) ?? whole;
  });

const attributesOf = (tag: string) => {
  const attributes = new Map<string, string>();

  for (const match of tag.matchAll(
    /(?<key>[\w:-]+)\s*=\s*(?:"(?<double>[^"]*)"|'(?<single>[^']*)'|(?<bare>[^\s>]+))/gu,
  )) {
    const key = match.groups?.key?.toLowerCase();
    const value = match.groups?.double ?? match.groups?.single ?? match.groups?.bare ?? "";

    if (key !== undefined) {
      attributes.set(key, decodeEntities(value).trim());
    }
  }

  return attributes;
};

const metaOf = (html: string) => {
  const meta = new Map<string, string>();

  for (const match of html.matchAll(/<meta\b[^>]*>/giu)) {
    const attributes = attributesOf(match[0]);
    const key = (attributes.get("property") ?? attributes.get("name") ?? "").toLowerCase();
    const content = attributes.get("content");

    if (key !== "" && content !== undefined && content !== "" && !meta.has(key)) {
      meta.set(key, content);
    }
  }

  return meta;
};

const absolute = (value: string | undefined, base: URL) => {
  if (value === undefined || value === "") {
    return null;
  }

  try {
    const url = new URL(value, base);

    return url.protocol === "https:" || url.protocol === "http:" ? url.href : null;
  } catch {
    return null;
  }
};

const first = (meta: Map<string, string>, keys: string[]) =>
  keys.map((key) => meta.get(key)).find((value) => value !== undefined && value !== "");

const VIDEO_EXTENSION = /\.(?:mp4|m4v|mov|webm)(?:$|\?)/iu;

const authorOf = (meta: Map<string, string>, title: string, page: URL) => {
  const articleAuthor = meta.get("article:author") ?? "";
  const authorUrl = absolute(articleAuthor, page);
  const creator = meta.get("twitter:creator")?.replace(/^@/u, "");
  const xName = /^(?<name>.+?) \(@(?<handle>\w+)\) on X$/u.exec(title)?.groups;

  if (xName?.name !== undefined && xName.handle !== undefined) {
    return { name: xName.name, url: `https://x.com/${xName.handle}` };
  }

  const handle = creator === undefined || creator === "" ? null : creator;

  const name =
    first(meta, ["author", "article:author:name"]) ??
    (authorUrl === null && articleAuthor !== "" ? articleAuthor : undefined) ??
    (handle === null ? undefined : `@${handle}`);

  if (name === undefined) {
    return null;
  }

  return {
    name: name.slice(0, 80),
    url: authorUrl ?? (handle === null ? "" : `https://x.com/${handle}`),
  };
};

/** What a page's `<meta>` tags and `<title>` say about it: title, note, author, and its image and video. */
export const parseLinkPreview = (html: string, page: URL) => {
  const meta = metaOf(html);
  const titleTag = /<title[^>]*>(?<text>[^<]*)<\/title>/iu.exec(html)?.groups?.text ?? "";
  const title = first(meta, ["og:title", "twitter:title"]) ?? decodeEntities(titleTag).trim();

  const video = absolute(
    first(meta, ["og:video:secure_url", "og:video:url", "og:video", "twitter:player:stream"]),
    page,
  );

  return {
    author: authorOf(meta, title, page),
    description: (first(meta, ["og:description", "twitter:description", "description"]) ?? "")
      .replaceAll(/\s+/gu, " ")
      .slice(0, 2000),
    image: absolute(
      first(meta, ["og:image:secure_url", "og:image:url", "og:image", "twitter:image"]),
      page,
    ),
    title: title.replaceAll(/\s+/gu, " ").slice(0, 80),
    url: page.href,
    video: video !== null && VIDEO_EXTENSION.test(video) ? video : null,
  } satisfies LinkPreview;
};

/** Reads a public page's title, note, author, image and video. */
export const previewLink = async (url: string, options?: PublicFetch) => {
  const page = await fetchPublic(
    url,
    { accept: "text/html,application/xhtml+xml", limit: PAGE_MAX_BYTES },
    options,
  );

  if (!page.contentType.includes("html")) {
    throw refuse("This link isn't a web page");
  }

  return parseLinkPreview(page.body.toString("utf-8"), page.url);
};

const isAvatar = (url: string) => /\/profile_images\//u.test(url);

/**
 * The media a link's page shows, as a file a reference can keep: its video when it fits, else its
 * image (not an avatar), or null when neither can be read.
 */
export const linkMedia = async (preview: LinkPreview, options?: PublicFetch) => {
  const candidates = [preview.video, preview.image].filter(
    (url): url is string => url !== null && !isAvatar(url),
  );

  const tryNext: (
    index: number,
  ) => Promise<{ body: Buffer; contentType: string; name: string } | null> = async (index) => {
    const url = candidates[index];

    if (url === undefined) {
      return null;
    }

    const file = await fetchPublic(
      url,
      { accept: "image/*,video/*", limit: REFERENCE_MAX_FILE_BYTES },
      options,
    ).catch(() => null);

    const extension = file ? referenceExtension(file.contentType) : undefined;

    if (!file || extension === undefined || referenceFileKind(file.contentType) === undefined) {
      return await tryNext(index + 1);
    }

    return { body: file.body, contentType: file.contentType, name: `link${extension}` };
  };

  return await tryNext(0);
};
