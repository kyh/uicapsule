import Negotiator from "negotiator";

const REPRESENTATIONS = [
  { mediaType: "text/html", offer: "text/html;charset=utf-8" },
  { mediaType: "text/markdown", offer: "text/markdown;charset=utf-8" },
] as const;

const OFFERS = REPRESENTATIONS.map(({ offer }) => offer);

export const MARKDOWN_CONTENT_TYPE = "text/markdown; charset=utf-8";

/**
 * RFC 9110 §12.5.1 proactive negotiation between the HTML and Markdown representations of a page,
 * the acceptmarkdown.com contract: the most specific matching range sets each one's weight, and a
 * tie goes to the more specific range, then to the client's order, then to HTML. `null` means the
 * header rules out both, the one case for a 406. No header, or one holding no media range at all,
 * states no constraint and gets HTML.
 */
export const negotiateMediaType = (accept: string | null) => {
  if (accept?.includes("/") !== true) {
    return REPRESENTATIONS[0].mediaType;
  }

  const offer = new Negotiator({ headers: { accept } }).mediaType(OFFERS);

  return (
    REPRESENTATIONS.find((representation) => representation.offer === offer)?.mediaType ?? null
  );
};

/**
 * Adds `Accept` to an existing `Vary` without clobbering it. Next.js already
 * varies on its RSC headers, so a plain `set` would drop them and let a CDN
 * hand a flight payload to a document request.
 */
export const withVaryAccept = (existing: string | null) => {
  if (existing === null || existing.trim() === "") {
    return "Accept";
  }

  const tokens = existing
    .split(",")
    .map((token) => token.trim())
    .filter(Boolean);

  if (tokens.some((token) => token.toLowerCase() === "accept")) {
    return tokens.join(", ");
  }

  return [...tokens, "Accept"].join(", ");
};

/** Body for a 406, per RFC 9110's recommendation to list what is available. */
export const notAcceptableBody = (requested: string | null) =>
  [
    "This resource is available in:",
    ...REPRESENTATIONS.map(({ mediaType }) => `- ${mediaType}`),
    "",
    `You requested: ${requested ?? "(no Accept header)"}`,
    "",
  ].join("\n");
