import { mcp } from "@orpc/mcp";
import { ORPCError, os } from "@orpc/server";
import { captureRefSchema } from "@repo/contract/capture/capture-schema";
import { getCapture, listCaptures, removeCapture } from "@repo/service/capture/capture-service";
import type { Owner } from "@repo/service/capture/capture-service";

import { SIGN_IN_NOTE } from "#/lib/agent/mcp-publish.ts";

const reads = { destructiveHint: false, openWorldHint: false, readOnlyHint: true };

/** The capture tools, named so the route can tell a call to one before it reads a token. */
export const CAPTURE_TOOL_NAMES = ["delete_capture", "get_capture", "list_captures"] as const;

/**
 * The capture tools for the signed-in account, or for nobody: the route answers a call to one
 * without a token with a sign-in challenge before it reaches a handler.
 */
export const captureTools = (signedIn: Owner | null) => {
  const account = () => {
    if (!signedIn) {
      throw new ORPCError("UNAUTHORIZED", { message: "Sign in to read your captures." });
    }

    return signedIn;
  };

  return {
    delete_capture: os
      .meta(
        mcp.tool({
          annotations: { destructiveHint: true, idempotentHint: false, openWorldHint: false },
          description: `${SIGN_IN_NOTE} Delete one capture and its files for good.`,
          title: "Delete capture",
        }),
      )
      .input(captureRefSchema)
      .handler(async ({ input }) => await removeCapture(account(), input.id)),

    get_capture: os
      .meta(
        mcp.tool({
          annotations: reads,
          description: `${SIGN_IN_NOTE} Get one capture: its name, note, references, the page it came from with the element's selector and HTML when there is one, its build status, and the URL of each file (screenshots and videos). Open the files to see what to build.`,
          title: "Get capture",
        }),
      )
      .input(captureRefSchema)
      .handler(async ({ input }) => await getCapture(account(), input.id)),

    list_captures: os
      .meta(
        mcp.tool({
          annotations: reads,
          description: `${SIGN_IN_NOTE} List the captures in this account's build queue, newest first: id, name, note, page address, first file's URL and build status. Call get_capture for the rest.`,
          title: "List captures",
        }),
      )
      .handler(async () => {
        const captures = await listCaptures(account());

        return captures.map(({ build, createdAt, description, files, id, name, source }) => ({
          build: build?.status ?? "saved",
          createdAt,
          description,
          id,
          name,
          pageUrl: source?.url ?? null,
          preview: files[0]?.url ?? null,
        }));
      }),
  };
};
