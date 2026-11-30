import { mcp } from "@orpc/mcp";
import { ORPCError, os } from "@orpc/server";
import { bookmarkRefSchema } from "@repo/contract/bookmark/bookmark-schema";
import {
  getBookmark,
  listBookmarks,
  removeBookmark,
} from "@repo/service/bookmark/bookmark-service";
import type { Owner } from "@repo/service/bookmark/bookmark-service";

import { SIGN_IN_NOTE } from "@/lib/agent/mcp-publish";

const reads = { destructiveHint: false, openWorldHint: false, readOnlyHint: true };

/** The bookmark tools, named so the route can tell a call to one before it reads a token. */
export const BOOKMARK_TOOL_NAMES = ["delete_bookmark", "get_bookmark", "list_bookmarks"] as const;

/**
 * The bookmark tools for the signed-in account, or for nobody: the route answers a call to one
 * without a token with a sign-in challenge before it reaches a handler.
 */
export const bookmarkTools = (signedIn: Owner | null) => {
  const account = () => {
    if (!signedIn) {
      throw new ORPCError("UNAUTHORIZED", { message: "Sign in to read your bookmarks." });
    }

    return signedIn;
  };

  return {
    delete_bookmark: os
      .meta(
        mcp.tool({
          annotations: { destructiveHint: true, idempotentHint: false, openWorldHint: false },
          description: `${SIGN_IN_NOTE} Delete one bookmark and its files for good.`,
          title: "Delete bookmark",
        }),
      )
      .input(bookmarkRefSchema)
      .handler(async ({ input }) => await removeBookmark(account(), input.id)),

    get_bookmark: os
      .meta(
        mcp.tool({
          annotations: reads,
          description: `${SIGN_IN_NOTE} Get one bookmark: its name, note, page address, references, the captured element's selector and HTML when there is one, and the URL of each file (the screenshot first, then any video). Open the files to see what to build.`,
          title: "Get bookmark",
        }),
      )
      .input(bookmarkRefSchema)
      .handler(async ({ input }) => await getBookmark(account(), input.id)),

    list_bookmarks: os
      .meta(
        mcp.tool({
          annotations: reads,
          description: `${SIGN_IN_NOTE} List the captures this account saved with the browser extension, newest first: id, name, note, page address and screenshot URL. Call get_bookmark for the rest.`,
          title: "List bookmarks",
        }),
      )
      .handler(async () => {
        const bookmarks = await listBookmarks(account());

        return bookmarks.map(({ createdAt, description, files, id, name, pageUrl }) => ({
          createdAt,
          description,
          id,
          name,
          pageUrl,
          screenshot: files[0]?.url ?? null,
        }));
      }),
  };
};
