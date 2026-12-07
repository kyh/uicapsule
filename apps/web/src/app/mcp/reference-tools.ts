import { mcp } from "@orpc/mcp";
import { os } from "@orpc/server";
import {
  referenceRefSchema,
  createReferenceSchema,
  prepareReferenceSchema,
  updateReferenceSchema,
} from "@repo/contract/reference/reference-schema";
import {
  buildReference,
  createReference,
  prepareReference,
  removeReference,
  updateReference,
} from "@repo/service/reference/reference-service";
import type { Publisher } from "@repo/service/component/component-publish";

import { destroys, openWorld, writes } from "#/lib/agent/mcp-annotations.ts";
import { SIGN_IN_NOTE, uploadCommand } from "#/lib/agent/mcp-publish.ts";

/** The reference tools, for the account `account` returns (it throws when nobody is signed in). */
export const referenceTools = (account: () => Publisher) => ({
  build_reference: os
    .meta(
      mcp.tool({
        annotations: { ...writes, ...openWorld, idempotentHint: false },
        description: `${SIGN_IN_NOTE} Have the UICapsule agent build one of the account's references and publish it, private, into the account; it counts against the account's monthly agent builds. For an admin it builds the reference into a pull request on the UICapsule repository instead, with no monthly limit. get shows its progress, and the pull request once it is open. Only when the user asks the UICapsule agent to build it rather than you.`,
        title: "Build reference",
      }),
    )
    .input(referenceRefSchema)
    .handler(async ({ input }) => await buildReference(account(), input.id)),

  delete_reference: os
    .meta(
      mcp.tool({
        annotations: { ...destroys, idempotentHint: false },
        description: `${SIGN_IN_NOTE} Delete one reference and its files for good.`,
        title: "Delete reference",
      }),
    )
    .input(referenceRefSchema)
    .handler(async ({ input }) => await removeReference(account(), input.id)),

  save_reference: os
    .meta(
      mcp.tool({
        annotations: { ...writes, ...openWorld, idempotentHint: false },
        description: `${SIGN_IN_NOTE} Save a reference once start_reference's uploads are done: what the user saw, their note, tags, who made the original, links to where they saw it, and the page it came from. Saved with links and no files, the first link's page is read for its image or video and its author. It goes into the account's references. Returns the saved reference.`,
        title: "Save reference",
      }),
    )
    .input(createReferenceSchema)
    .handler(async ({ input }) => await createReference(account(), input)),

  start_reference: os
    .meta(
      mcp.tool({
        annotations: { ...writes, idempotentHint: false },
        description: `${SIGN_IN_NOTE} Start saving a reference: name its screenshots or recordings (up to three, images or videos) and get a reference id and one signed upload URL, with the curl command that uses it, per file. Pass no files for a reference that is only links. Then call save_reference with the id.`,
        title: "Start reference",
      }),
    )
    .input(prepareReferenceSchema)
    .handler(async ({ input }) => {
      const { id, uploads } = await prepareReference(account(), input, new Headers());

      return {
        guidance:
          uploads.length === 0
            ? `Call save_reference with id "${id}".`
            : `Run every upload command within 15 minutes, then call save_reference with id "${id}".`,
        id,
        uploads: uploads.map((upload) => ({
          ...upload,
          command: uploadCommand({ ...upload, path: upload.name }),
        })),
      };
    }),

  update_reference: os
    .meta(
      mcp.tool({
        annotations: { ...destroys, idempotentHint: true },
        description: `${SIGN_IN_NOTE} Change a saved reference's name, note, tags or author. A field left out stays as it is; tags replace the reference's tags. Only when the user asks, or to tag references they asked you to organize.`,
        title: "Update reference",
      }),
    )
    .input(updateReferenceSchema)
    .handler(async ({ input }) => await updateReference(account(), input)),
});
