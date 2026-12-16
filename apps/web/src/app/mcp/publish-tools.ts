import { mcp } from "@orpc/mcp";
import { os } from "@orpc/server";
import { publishSchema } from "@repo/contract/component/component-schema";
import { publishBuild } from "@repo/service/component/component-publish";
import type { AccountHolder } from "@repo/service/account/account-holder";

import { destroys, openWorld } from "#/lib/agent/mcp-annotations.ts";
import { SIGN_IN_NOTE } from "#/lib/agent/mcp-publish.ts";
import { signInRequired } from "#/lib/agent/mcp-sign-in.ts";

/** Publishing, for the account `account` returns (it throws when nobody is signed in). */
export const publishTools = (account: () => AccountHolder) => ({
  publish_ui: os
    .meta(
      mcp.tool({
        _meta: signInRequired,
        annotations: { ...destroys, ...openWorld, idempotentHint: true },
        description: `${SIGN_IN_NOTE} Make a build uploaded with get_ui_upload_urls the live version of the slug, creating the component, private, on its first publish. It replaces the slug's previous build, which stays stored but no longer shows. Pass the reference id when you built it from one of the user's references: it is recorded as a build of that reference, which can have many.`,
        title: "Publish UI",
      }),
    )
    .input(publishSchema)
    .handler(async ({ input }) => {
      const published = await publishBuild(account(), input);

      return {
        ...published,
        guidance:
          published.visibility === "private"
            ? `Live at ${published.previewUrl}, private: give the person this keyed link. Make it public with update_ui only if they ask.`
            : `Live at ${published.previewUrl}: give the person this link.`,
      };
    }),
});
