import { mcp } from "@orpc/mcp";
import { os } from "@orpc/server";
import {
  referenceRefSchema,
  createReferenceSchema,
} from "@repo/contract/reference/reference-schema";
import { buildReference, createReference } from "@repo/service/reference/reference-service";
import type { AccountHolder } from "@repo/service/account/account-holder";

import { openWorld, writes } from "#/lib/agent/mcp-annotations.ts";
import { SIGN_IN_NOTE } from "#/lib/agent/mcp-publish.ts";
import { signInRequired } from "#/lib/agent/mcp-sign-in.ts";

/** Saving and agent-building references, for the account `account` returns (it throws when nobody is signed in). */
export const referenceTools = (account: () => AccountHolder) => ({
  build_ui: os
    .meta(
      mcp.tool({
        _meta: signInRequired,
        annotations: { ...writes, ...openWorld, idempotentHint: false },
        description: `${SIGN_IN_NOTE} Have the UICapsule agent build one of the account's captures into a working component and publish it, private, into the account. An account gets a few of these a month, and search_ui with mineOnly: true says how many are left. For an admin it opens a pull request on the UICapsule repository instead, with no monthly limit. get_ui_details shows its progress, and the pull request once it is open. Only when the user asks the UICapsule agent to build it rather than you.`,
        title: "Build UI",
      }),
    )
    .input(referenceRefSchema)
    .handler(async ({ input }) => await buildReference(account(), input.id)),

  save_ui: os
    .meta(
      mcp.tool({
        _meta: signInRequired,
        annotations: { ...writes, ...openWorld, idempotentHint: false },
        description: `${SIGN_IN_NOTE} Save a capture, a reference to UI the user saw and may want built, once get_ui_upload_urls' uploads are done (or with no files, from its links alone, still with the id get_ui_upload_urls returned): what the user saw, their note, tags, who made the original, links to where they saw it, and the page it came from. Saved with links and no files, the first link's page is read for its image or video and its author; a post on X brings every photo and video in it, its text and its author. A page the account already keeps from its link alone comes back as that capture, with any new tags added. A name, note or tags left empty are filled in from what it shows. It goes into the account's references at once, private, and returns the saved capture; while its status is saved or enriching its media and blank fields are still arriving, so read it again with get_ui_details a few seconds later.`,
        title: "Save UI reference",
      }),
    )
    .input(createReferenceSchema)
    .handler(async ({ input }) => await createReference(account(), input)),
});
