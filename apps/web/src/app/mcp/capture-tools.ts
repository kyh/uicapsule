import { mcp } from "@orpc/mcp";
import { ORPCError, os } from "@orpc/server";
import {
  captureRefSchema,
  createCaptureSchema,
  prepareCaptureSchema,
} from "@repo/contract/capture/capture-schema";
import {
  buildCapture,
  createCapture,
  getCapture,
  listCaptures,
  prepareCapture,
  removeCapture,
} from "@repo/service/capture/capture-service";
import type { Publisher } from "@repo/service/component/component-publish";

import { SIGN_IN_NOTE, uploadCommand } from "#/lib/agent/mcp-publish.ts";

const reads = { destructiveHint: false, openWorldHint: false, readOnlyHint: true };
const writes = { destructiveHint: false, openWorldHint: false };

/** The capture tools, named so the route can tell a call to one before it reads a token. */
export const CAPTURE_TOOL_NAMES = [
  "build_capture",
  "delete_capture",
  "get_capture",
  "list_captures",
  "save_capture",
  "start_capture",
] as const;

/**
 * The capture tools for the signed-in account, or for nobody: the route answers a call to one
 * without a token with a sign-in challenge before it reaches a handler.
 */
export const captureTools = (signedIn: Publisher | null) => {
  const account = () => {
    if (!signedIn) {
      throw new ORPCError("UNAUTHORIZED", { message: "Sign in to use your captures." });
    }

    return signedIn;
  };

  return {
    build_capture: os
      .meta(
        mcp.tool({
          annotations: { ...writes, idempotentHint: false },
          description: `${SIGN_IN_NOTE} Have the UICapsule agent build one of the account's captures and publish it, private, into the account. It counts against the account's monthly agent builds; get_capture shows its progress. Only when the user asks the UICapsule agent to build it rather than you.`,
          title: "Build capture",
        }),
      )
      .input(captureRefSchema)
      .handler(async ({ input }) => await buildCapture(account(), input.id)),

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

    save_capture: os
      .meta(
        mcp.tool({
          annotations: { ...writes, idempotentHint: false },
          description: `${SIGN_IN_NOTE} Save a capture once start_capture's uploads are done: what the user saw, their note, links to where they saw it, and the page it came from. It goes into the account's build queue, or, for an admin, is filed as a request issue on the repository, which the UICapsule agent builds into a pull request once it is labelled ready. Returns where it went.`,
          title: "Save capture",
        }),
      )
      .input(createCaptureSchema)
      .handler(async ({ input }) => await createCapture(account(), input)),

    start_capture: os
      .meta(
        mcp.tool({
          ...writes,
          description: `${SIGN_IN_NOTE} Start saving a capture: name its screenshots or recordings (up to three, images or videos) and get a capture id and one signed upload URL, with the curl command that uses it, per file. Pass no files for a capture that is only links. Then call save_capture with the id.`,
          title: "Start capture",
        }),
      )
      .input(prepareCaptureSchema)
      .handler(async ({ input }) => {
        const { id, uploads } = await prepareCapture(account(), input, new Headers());

        return {
          id,
          uploads: uploads.map((upload) => ({
            ...upload,
            command: uploadCommand({ ...upload, path: upload.name }),
          })),
        };
      }),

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
