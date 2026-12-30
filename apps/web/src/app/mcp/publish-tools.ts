import { mcp } from "@orpc/mcp";
import { os } from "@orpc/server";
import { bundleIdSchema, publishSchema } from "@repo/contract/reference/component-schema";
import { publishComponent } from "@repo/service/reference/component-publish";
import type { AccountHolder } from "@repo/service/account/account-holder";
import { z } from "zod";

import { destroys, openWorld } from "#/lib/agent/mcp-annotations.ts";
import { SIGN_IN_NOTE } from "#/lib/agent/mcp-publish.ts";
import { signInRequired } from "#/lib/agent/mcp-sign-in.ts";

const { bundle: _bundle, referenceIds, ...component } = publishSchema.shape;

const publishInput = z.object({
  ...component,
  captureIds: referenceIds.describe("Every capture of the account this component was made from"),
  upload: bundleIdSchema.describe("The upload id get_ui_upload_urls returned"),
});

/** Publishing, for the account `account` returns (it throws when nobody is signed in). */
export const publishTools = (account: () => AccountHolder) => ({
  publish_ui: os
    .meta(
      mcp.tool({
        _meta: signInRequired,
        annotations: { ...destroys, ...openWorld, idempotentHint: true },
        description: `${SIGN_IN_NOTE} Publish a component whose files are uploaded with get_ui_upload_urls as a reference on the user's account, private on its first publish. Publishing a slug again replaces what it serves. Pass captureIds, the id of every one of the user's own captures you made it from: they stay linked, and a capture can have many components.`,
        title: "Publish UI",
      }),
    )
    .input(publishInput)
    .handler(async ({ input: { captureIds, upload, ...rest } }) => {
      const published = await publishComponent(account(), {
        ...rest,
        bundle: upload,
        referenceIds: captureIds,
      });

      return {
        ...published,
        guidance:
          published.visibility === "private"
            ? `Live at ${published.previewUrl}, private: give the person this keyed link. Make it public with update_ui only if they ask.`
            : `Live at ${published.previewUrl}: give the person this link.`,
      };
    }),
});
