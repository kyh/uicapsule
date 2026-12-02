import { mcp } from "@orpc/mcp";
import { ORPCError, os } from "@orpc/server";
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
  submitComponent,
  unpublish,
} from "@repo/service/component/component-publish";
import type { Publisher } from "@repo/service/component/component-publish";
import { claimUsername } from "@repo/service/component/component-store";
import { z } from "zod";

import { SIGN_IN_NOTE, bundleRules, uploadCommand } from "#/lib/agent/mcp-publish.ts";
import { revalidateFeatured } from "#/lib/content/featured-cache.ts";

const writes = { annotations: { destructiveHint: false, openWorldHint: false } };

const withUsername = async (publisher: Publisher, username: string | undefined) => {
  if (
    (publisher.username !== null && publisher.username !== "") ||
    username === undefined ||
    username === ""
  ) {
    return publisher;
  }

  const claimed = await claimUsername(publisher.id, username);

  if (claimed === undefined || claimed === null || claimed === "") {
    throw new ORPCError("CONFLICT", {
      message: `The username ${username} is taken. Pick another.`,
    });
  }

  return { ...publisher, username: claimed };
};

/** The publishing tools, named so the route can tell a call to one before it reads a token. */
export const PUBLISH_TOOL_NAMES = [
  "get_upload_urls",
  "list_my_components",
  "publish_component",
  "set_component_visibility",
  "start_publish",
  "submit_component",
  "unpublish_component",
] as const;

/**
 * The publishing tools for the signed-in account, or for nobody: the route answers a call to one
 * without a token with a sign-in challenge before it reaches a handler.
 */
export const publishTools = (signedIn: Publisher | null) => {
  const account = () => {
    if (!signedIn) {
      throw new ORPCError("UNAUTHORIZED", { message: "Sign in to publish." });
    }

    return signedIn;
  };

  return {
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

        return {
          uploads: uploads.map((upload) => ({ ...upload, command: uploadCommand(upload) })),
        };
      }),

    list_my_components: os
      .meta(
        mcp.tool({
          annotations: { destructiveHint: false, openWorldHint: false, readOnlyHint: true },
          description: `${SIGN_IN_NOTE} List this account's content components, newest first, with each one's visibility, review status and preview URL (a private one's URL carries its key).`,
          title: "List my components",
        }),
      )
      .handler(async () => await listPublished(account())),

    publish_component: os
      .meta(
        mcp.tool({
          annotations: { destructiveHint: true, idempotentHint: true, openWorldHint: false },
          description: `${SIGN_IN_NOTE} Make an uploaded build the live version of the slug, creating the component, private, on its first publish. It replaces the slug's previous build, which stays stored but no longer shows. Pass the capture id when you built it from one of the user's captures.`,
          title: "Publish component",
        }),
      )
      .input(publishSchema)
      .handler(async ({ input }) => await publishBuild(account(), input)),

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
        const claimed = await withUsername(account(), input.username);
        const { assetBase, build } = await startBuild(claimed, input.slug);

        return { assetBase, build, slug: input.slug, ...bundleRules(assetBase) };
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
      .handler(async ({ input }) => {
        const removed = await unpublish(account(), input.slug);
        revalidateFeatured();

        return removed;
      }),

    set_component_visibility: os
      .meta(
        mcp.tool({
          ...writes,
          description: `${SIGN_IN_NOTE} Make a component public, listed on the user's profile, or private, reachable only by its keyed preview link. Making it private withdraws it from the gallery. Only when the user asks.`,
          title: "Set component visibility",
        }),
      )
      .input(setVisibilitySchema)
      .handler(async ({ input }) => {
        const changed = await changeVisibility(account(), input.slug, input.visibility);
        revalidateFeatured();

        return changed;
      }),

    submit_component: os
      .meta(
        mcp.tool({
          ...writes,
          description: `${SIGN_IN_NOTE} Ask for a public component to be featured in the gallery. An admin reviews it; list_my_components shows the answer. Only when the user asks.`,
          title: "Submit component",
        }),
      )
      .input(componentRefSchema)
      .handler(async ({ input }) => await submitComponent(account(), input.slug)),
  };
};
