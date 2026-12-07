import { mcp } from "@orpc/mcp";
import { os } from "@orpc/server";
import {
  createUploadSchema,
  handleSchema,
  publishSchema,
  componentSlugSchema,
  componentRefSchema,
  setVisibilitySchema,
} from "@repo/contract/component/component-schema";
import {
  createUploads,
  listPublished,
  publishBuild,
  changeVisibility,
  startBuild,
  unpublish,
} from "@repo/service/component/component-publish";
import type { Publisher } from "@repo/service/component/component-publish";
import { z } from "zod";

import { SIGN_IN_NOTE, bundleRules, uploadCommand } from "#/lib/agent/mcp-publish.ts";

const writes = { annotations: { destructiveHint: false, openWorldHint: false } };

/** The publishing tools, for the account `account` returns (it throws when nobody is signed in). */
export const publishTools = (account: () => Publisher) => ({
  get_upload_urls: os
    .meta(
      mcp.tool({
        ...writes,
        description: `${SIGN_IN_NOTE} Get a signed upload URL, and the curl command that uses it, for each file of a build. Run every command from the directory the bundle was written to. URLs last 15 minutes; files already uploaded to this build are left out.`,
        title: "Get upload URLs",
      }),
    )
    .input(createUploadSchema)
    .handler(async ({ input }) => {
      const { uploads } = await createUploads(account(), input);
      const publish = `call publish_component with build "${input.build}", its slug and a name`;

      return {
        guidance:
          uploads.length === 0
            ? `Every file is already uploaded: ${publish}.`
            : `Run every command from the bundle's directory within 15 minutes, then ${publish}.`,
        uploads: uploads.map((upload) => ({ ...upload, command: uploadCommand(upload) })),
      };
    }),

  list_my_components: os
    .meta(
      mcp.tool({
        annotations: { destructiveHint: false, openWorldHint: false, readOnlyHint: true },
        description: `${SIGN_IN_NOTE} List this account's content components, newest first, with each one's visibility and preview URL (a private one's URL carries its key).`,
        title: "List my components",
      }),
    )
    .handler(async () => await listPublished(account())),

  publish_component: os
    .meta(
      mcp.tool({
        annotations: { destructiveHint: true, idempotentHint: true, openWorldHint: false },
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

  start_publish: os
    .meta(
      mcp.tool({
        ...writes,
        description: `${SIGN_IN_NOTE} Start publishing a component under a slug: reserves a build and returns its id, the assetBase URL its files will live under, and the rules and an esbuild command for bundling it.`,
        title: "Start publish",
      }),
    )
    .input(
      z.object({
        slug: componentSlugSchema.describe(
          'The component\'s slug under /u/<username>/, e.g. "rotary-knob". Publishing an existing slug again replaces its build.',
        ),
        username: handleSchema
          .optional()
          .describe(
            "Only for an account with no username yet: the one to claim. It names every URL the account publishes and cannot be changed here later.",
          ),
      }),
    )
    .handler(async ({ input }) => {
      const { assetBase, build } = await startBuild(account(), input.slug, input.username);

      return {
        assetBase,
        build,
        guidance: `Bundle the component by these rules into one directory, then call get_upload_urls with build "${build}" and every file in it.`,
        slug: input.slug,
        ...bundleRules(assetBase),
      };
    }),

  unpublish_component: os
    .meta(
      mcp.tool({
        annotations: { destructiveHint: true, idempotentHint: false, openWorldHint: false },
        description: `${SIGN_IN_NOTE} Take a published component down and delete every build of it. Its preview URL stops working and the slug is free to publish again. Only when the user asks to remove it.`,
        title: "Unpublish component",
      }),
    )
    .input(componentRefSchema)
    .handler(async ({ input }) => await unpublish(account(), input.slug)),

  set_component_visibility: os
    .meta(
      mcp.tool({
        ...writes,
        description: `${SIGN_IN_NOTE} Make a component public, listed on the user's profile, or private, reachable only by its keyed preview link. Only when the user asks.`,
        title: "Set component visibility",
      }),
    )
    .input(setVisibilitySchema)
    .handler(async ({ input }) => await changeVisibility(account(), input.slug, input.visibility)),
});
