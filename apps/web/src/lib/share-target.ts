/** What another app hands the share target, as `/share?title=&text=&url=` query values. */
export type ShareParams = Record<string, string | string[] | undefined>;

/** A link shared into the app, ready to save: its address, a name and any text shared with it. */
export interface SharedLink {
  name: string;
  /** Whether `name` came from what was shared rather than from the address alone. */
  named: boolean;
  note: string;
  url: string;
}

const NAME_MAX = 80;
const NOTE_MAX = 2000;

const URL_IN_TEXT = /https?:\/\/[^\s<>"']+/giu;
const TRAILING_PUNCTUATION = /[.,;:!?}]+$/u;

const X_HOSTS = new Set([
  "mobile.twitter.com",
  "twitter.com",
  "www.twitter.com",
  "x.com",
  "www.x.com",
]);

const X_POST = /^\/(?<handle>\w{1,15})\/status\/\d+/u;

const first = (value: string | string[] | undefined) =>
  (Array.isArray(value) ? value[0] : value)?.trim() ?? "";

const collapse = (value: string) => value.replaceAll(/\s+/gu, " ").trim();

const clip = (value: string, max: number) =>
  value.length <= max ? value : `${value.slice(0, max - 1).trimEnd()}…`;

const parseLink = (value: string) => {
  if (!URL.canParse(value)) {
    return null;
  }

  const url = new URL(value);

  if (url.protocol !== "https:" && url.protocol !== "http:") {
    return null;
  }

  const tracking = [...url.searchParams.keys()].filter(
    (key) => key.startsWith("utm_") || (X_HOSTS.has(url.hostname) && (key === "s" || key === "t")),
  );

  for (const key of tracking) {
    url.searchParams.delete(key);
  }

  url.hash = "";

  return url;
};

const count = (value: string, character: string) => value.split(character).length - 1;

const OPENERS = new Map([
  [")", "("],
  ["]", "["],
]);

const unbalancedClose = (link: string) => {
  const close = link.at(-1) ?? "";
  const open = OPENERS.get(close);

  return open !== undefined && count(link, close) > count(link, open);
};

const trimLink = (link: string) => {
  let trimmed = link.replace(TRAILING_PUNCTUATION, "");

  while (unbalancedClose(trimmed)) {
    trimmed = trimmed.slice(0, -1).replace(TRAILING_PUNCTUATION, "");
  }

  return trimmed;
};

const linksIn = (text: string) =>
  [...text.matchAll(URL_IN_TEXT)].map((match) => trimLink(match[0]));

const withoutLinks = (text: string) => collapse(text.replaceAll(URL_IN_TEXT, " "));

const fallbackName = (url: URL) => {
  const handle = X_HOSTS.has(url.hostname) ? X_POST.exec(url.pathname)?.groups?.handle : undefined;

  return handle === undefined
    ? `Saved from ${url.hostname.replace(/^www\./u, "")}`
    : `Post by @${handle}`;
};

/**
 * Reads what a share sheet sent. Apps disagree on where the link goes: some fill `url`, others
 * (X on Android among them) put it inside `text`, so the first web address anywhere wins. Tracking
 * parameters are dropped. Null when nothing shared is a web address.
 */
export const sharedLink = (params: ShareParams) => {
  const title = first(params.title);
  const text = first(params.text);
  const candidates = [first(params.url), ...linksIn(text), ...linksIn(title)].filter(Boolean);
  const url = candidates.map(parseLink).find((link) => link !== null);

  if (url === undefined) {
    return null;
  }

  const titleName = withoutLinks(title);
  const note = withoutLinks(text);
  const name = titleName || note;

  return {
    name: clip(name || fallbackName(url), NAME_MAX),
    named: name !== "",
    note: note !== "" && (titleName !== "" || note.length > NAME_MAX) ? clip(note, NOTE_MAX) : "",
    url: url.href,
  } satisfies SharedLink;
};

/**
 * Whether a share may save without a tap: only when the browser itself opened the page (a share
 * sheet, a shortcut, a typed address) or the site linked to it. A link on another site arrives as
 * `cross-site` and waits for the tap, so no page can save or file on a visitor's behalf.
 */
export const shareSavesAtOnce = (secFetchSite: string | null) =>
  secFetchSite === "none" || secFetchSite === "same-origin";

/** The `/share` address that shares `link` again, to come back to after signing in. */
export const shareHref = (link: SharedLink) => {
  const params = new URLSearchParams({ url: link.url });

  if (link.named) {
    params.set("title", link.name);
  }

  if (link.note !== "") {
    params.set("text", link.note);
  }

  return `/share?${params.toString()}`;
};

const comparable = (value: string) => {
  const url = parseLink(value);

  if (url === null) {
    return null;
  }

  const host = url.hostname.replace(/^(?:www|mobile)\./u, "");

  url.hostname = host === "twitter.com" ? "x.com" : host;
  url.protocol = "https:";
  url.pathname = url.pathname.replace(/\/+$/u, "");

  return url.href;
};

/**
 * Whether two links name the same page, ignoring tracking parameters, `www.` and `mobile.`, a
 * trailing slash, http against https and twitter.com against x.com.
 */
export const sameLink = (a: string, b: string) => {
  const left = comparable(a);

  return left !== null && left === comparable(b);
};
