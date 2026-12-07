import { mcp } from "@orpc/mcp";
import { os } from "@orpc/server";
import {
  publishSchema,
  componentRefSchema,
  setVisibilitySchema,
} from "@repo/contract/component/component-schema";
import {
  listPublished,
  publishBuild,
  changeVisibility,
  unpublish,
} from "@repo/service/component/component-publish";
import type { Publisher } from "@repo/service/component/component-publish";

import { destroys, openWorld, reads } from "#/lib/agent/mcp-annotations.ts";
import { SIGN_IN_NOTE } from "#/lib/agent/mcp-publish.ts";

/** The publishing tools, for the account `account` returns (it throws when nobody is signed in). */
export const publishTools = (account: () => Publisher) => ({
  list_my_components: os
    .meta(
      mcp.tool({
        annotations: reads,
        description: `${SIGN_IN_NOTE} List this account's content components, newest first, with each one's visibility and preview URL (a private one's URL carries its key).`,
        title: "List my components",
      }),
    )
    .handler(async () => await listPublished(account())),

  publish_component: os
    .meta(
      mcp.tool({
        annotations: { ...destroys, ...openWorld, idempotentHint: true },
        description: `${SIGN_IN_NOTE} Make an uploaded build the live version of the slug, creating the component, private, on its first publish. It replaces the slug's previous build, which stays stored but no longer shows. Pass the reference id when you built it from one of the user's references.`,
        title: "Publish component",
      }),
    )
    .input(publishSchema)
    .handler(async ({ input }) => {
      const published = await publishBuild(account(), input);

      return {
        ...published,
        guidance:
          published.visibility === "private"
            ? `Live at ${published.previewUrl}, private: give the person this keyed link. Make it public with set_component_visibility only if they ask.`
            : `Live at ${published.previewUrl}: give the person this link.`,
      };
    }),

  unpublish_component: os
    .meta(
      mcp.tool({
        annotations: { ...destroys, idempotentHint: false },
        description: `${SIGN_IN_NOTE} Take a published component down and delete every build of it. Its preview URL stops working and the slug is free to publish again. Only when the user asks to remove it.`,
        title: "Unpublish component",
      }),
    )
    .input(componentRefSchema)
    .handler(async ({ input }) => await unpublish(account(), input.slug)),

  set_component_visibility: os
    .meta(
      mcp.tool({
        annotations: { ...destroys, ...openWorld, idempotentHint: true },
        description: `${SIGN_IN_NOTE} Make a component public, listed on the user's profile, or private, reachable only by its keyed preview link. Only when the user asks.`,
        title: "Set component visibility",
      }),
    )
    .input(setVisibilitySchema)
    .handler(async ({ input }) => await changeVisibility(account(), input.slug, input.visibility)),
});
