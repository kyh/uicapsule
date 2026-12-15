const X_HOSTS = new Set(["twitter.com", "x.com"]);

const TRACKING = (host: string, key: string) =>
  key.startsWith("utm_") || (X_HOSTS.has(host) && (key === "s" || key === "t"));

const linkUrl = (value: string) => {
  if (!URL.canParse(value)) {
    return null;
  }

  const url = new URL(value);

  return url.protocol === "https:" || url.protocol === "http:" ? url : null;
};

/**
 * The form of a web link that every save of the same page shares, so one account keeps one
 * reference per page: https, no `www.` or `mobile.`, twitter.com as x.com, no trailing slash, no
 * fragment, and no tracking parameters, the rest sorted. Null for anything that isn't a web link.
 */
export const linkKey = (value: string) => {
  const url = linkUrl(value);

  if (url === null) {
    return null;
  }

  const host = url.hostname.replace(/^(?:www|mobile)\./u, "");

  url.protocol = "https:";
  url.hostname = host === "twitter.com" ? "x.com" : host;
  url.hash = "";
  url.pathname = url.pathname.replace(/\/+$/u, "");

  const tracking = [...url.searchParams.keys()].filter((key) => TRACKING(url.hostname, key));

  for (const key of tracking) {
    url.searchParams.delete(key);
  }

  url.searchParams.sort();

  return url.href;
};

/** A name for a link saved with none: `Post by @handle` for an X post, else `Saved from <host>`. */
export const linkFallbackName = (value: string) => {
  const url = linkUrl(value);

  if (url === null) {
    return "Saved link";
  }

  const host = url.hostname.replace(/^(?:www|mobile)\./u, "");

  const handle = X_HOSTS.has(host)
    ? /^\/(?<handle>\w{1,15})\/status\/\d+/u.exec(url.pathname)?.groups?.handle
    : undefined;

  return handle === undefined ? `Saved from ${host}` : `Post by @${handle}`;
};
