import type { ServerCapabilities } from "@modelcontextprotocol/server";

/**
 * Says no list on this server ever changes. Each request gets a fresh server whose tools and
 * resources are fixed until the next deploy, and nothing publishes a change. Left at the SDK's
 * default (`true`), a `subscriptions/listen` stream stays open with nothing to deliver until the
 * function's time limit ends it; with both off, the SDK acknowledges an empty subscription and
 * closes the stream at once.
 */
export const fixedLists = {
  resources: { listChanged: false },
  tools: { listChanged: false },
} satisfies ServerCapabilities;
