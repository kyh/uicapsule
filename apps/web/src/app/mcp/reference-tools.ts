import { mcp } from "@orpc/mcp";
import { os } from "@orpc/server";
import {
  referenceRefSchema,
  createReferenceSchema,
  updateReferenceSchema,
} from "@repo/contract/reference/reference-schema";
import {
  buildReference,
  createReference,
  removeReference,
  updateReference,
} from "@repo/service/reference/reference-service";
import type { Publisher } from "@repo/service/component/component-publish";

import { destroys, openWorld, writes } from "#/lib/agent/mcp-annotations.ts";
import { SIGN_IN_NOTE } from "#/lib/agent/mcp-publish.ts";

/** The reference tools, for the account `account` returns (it throws when nobody is signed in). */
export const referenceTools = (account: () => Publisher) => ({
  build_reference: os
    .meta(
      mcp.tool({
        annotations: { ...writes, ...openWorld, idempotentHint: false },
        description: `${SIGN_IN_NOTE} Have the UICapsule agent build one of the account's references and publish it, private, into the account; it counts against the account's monthly agent builds. For an admin it builds the reference into a pull request on the UICapsule repository instead, with no monthly limit. get_ui_details shows its progress, and the pull request once it is open. Only when the user asks the UICapsule agent to build it rather than you.`,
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
        description: `${SIGN_IN_NOTE} Save a reference once get_upload_urls' uploads are done (or with no files, from its links alone, still with the id get_upload_urls returned): what the user saw, their note, tags, who made the original, links to where they saw it, and the page it came from. Saved with links and no files, the first link's page is read for its image or video and its author. It goes into the account's references. Returns the saved reference.`,
        title: "Save reference",
      }),
    )
    .input(createReferenceSchema)
    .handler(async ({ input }) => await createReference(account(), input)),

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
