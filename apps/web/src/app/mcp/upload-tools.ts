import { mcp } from "@orpc/mcp";
import { ORPCError, os } from "@orpc/server";
import {
  componentBuildSchema,
  componentSlugSchema,
  createUploadSchema,
  handleSchema,
} from "@repo/contract/component/component-schema";
import { prepareReferenceSchema, referenceSlug } from "@repo/contract/reference/reference-schema";
import { createUploads, startBuild } from "@repo/service/component/component-publish";
import type { AccountHolder } from "@repo/service/account/account-holder";
import { prepareReference } from "@repo/service/reference/reference-service";
import { z } from "zod";

import { writes } from "#/lib/agent/mcp-annotations.ts";
import { toolError } from "#/lib/agent/mcp-guidance.ts";
import { SIGN_IN_NOTE, bundleRules, uploadCommand } from "#/lib/agent/mcp-publish.ts";
import { signInRequired } from "#/lib/agent/mcp-sign-in.ts";

const parsed = <T extends z.ZodType>(schema: T, value: z.input<T>) => {
  const result = schema.safeParse(value);

  if (!result.success) {
    throw new ORPCError("BAD_REQUEST", {
      data: { issues: result.error.issues },
      message: "Input validation failed",
    });
  }

  return result.data;
};

const uploadInput = z.object({
  build: componentBuildSchema
    .optional()
    .describe(
      "For a component: the build id the first call returned. Leave it out to reserve one.",
    ),
  files: z
    .array(
      z.object({
        path: z
          .string()
          .min(1)
          .max(200)
          .describe(
            "For a component, the file's path inside the bundle directory; for a reference, the file's name.",
          ),
        size: z.int().min(0).describe("The file's size in bytes."),
      }),
    )
    .optional()
    .describe(
      "Every file to upload. A component's go on the second call, with build; a reference's (up to three screenshots or recordings) on its only call, or none for a reference that is only links.",
    ),
  for: z
    .enum(["component", "reference"])
    .describe("What the files are for: a component to publish, or a reference to save."),
  slug: componentSlugSchema
    .optional()
    .describe(
      'For a component: its slug under /u/<username>/, e.g. "rotary-knob". Publishing an existing slug again replaces its build.',
    ),
  username: handleSchema
    .optional()
    .describe(
      "For a component, only for an account with no username yet: the one to claim. It names every URL the account publishes and cannot be changed here later.",
    ),
});

type UploadInput = z.infer<typeof uploadInput>;

const withCommands = (uploads: { contentType: string; path: string; url: string }[]) =>
  uploads.map((upload) => ({ ...upload, command: uploadCommand(upload) }));

const requireSlug = (slug: string | undefined) => {
  if (slug === undefined) {
    throw toolError(
      "BAD_REQUEST",
      "A component's uploads need its slug.",
      'Call get_ui_upload_urls again with for "component" and the slug to publish under.',
    );
  }

  return slug;
};

const reserveBuild = async (publisher: AccountHolder, input: UploadInput) => {
  const slug = requireSlug(input.slug);
  const { assetBase, build } = await startBuild(publisher, slug, input.username);

  return {
    assetBase,
    build,
    guidance: `Bundle the component by these rules into one directory, then call get_ui_upload_urls again with for "component", slug "${slug}", build "${build}" and every file in it.`,
    slug,
    ...bundleRules(assetBase),
  };
};

const componentUploads = async (publisher: AccountHolder, build: string, input: UploadInput) => {
  const upload = parsed(createUploadSchema, {
    build,
    files: input.files ?? [],
    slug: requireSlug(input.slug),
  });

  const { uploads } = await createUploads(publisher, upload);

  const publish = `call publish_ui with build "${upload.build}", slug "${upload.slug}" and a name`;

  return {
    build: upload.build,
    guidance:
      uploads.length === 0
        ? `Every file is already uploaded: ${publish}.`
        : `Run every command from the bundle's directory within 15 minutes, then ${publish}.`,
    uploads: withCommands(uploads),
  };
};

const referenceUploads = async (publisher: AccountHolder, input: UploadInput) => {
  const files = (input.files ?? []).map((file) => ({ name: file.path, size: file.size }));

  const prepared = await prepareReference(
    publisher,
    parsed(prepareReferenceSchema, { files }),
    new Headers(),
  );

  const id = referenceSlug(prepared.id);
  const { uploads } = prepared;

  return {
    guidance:
      uploads.length === 0
        ? `Call save_ui with id "${id}".`
        : `Run every command within 15 minutes, then call save_ui with id "${id}".`,
    id,
    uploads: withCommands(uploads.map((upload) => ({ ...upload, path: upload.name }))),
  };
};

/**
 * The one way files reach the account's storage, for a component build or a reference: signed upload
 * URLs, so file bytes never pass through a tool call.
 */
export const uploadTools = (account: () => AccountHolder) => ({
  get_ui_upload_urls: os
    .meta(
      mcp.tool({
        _meta: signInRequired,
        annotations: { ...writes, idempotentHint: false },
        description: `${SIGN_IN_NOTE} Get signed upload URLs, each with the curl command that uses it, so files go straight to the account's storage. For a reference: pass for "reference" and its files, run the commands, then call save_ui with the id it returns. For a component: first pass for "component" and its slug, which reserves a build and returns its assetBase and the bundling rules; bundle by them, then call again with the build and every file in the bundle, run the commands from the bundle's directory, then call publish_ui. URLs last 15 minutes; a component file already uploaded to the build is left out.`,
        title: "Get UI upload URLs",
      }),
    )
    .input(uploadInput)
    .handler(async ({ input }) => {
      if (input.for === "reference") {
        return await referenceUploads(account(), input);
      }

      return input.build === undefined
        ? await reserveBuild(account(), input)
        : await componentUploads(account(), input.build, input);
    }),
});
