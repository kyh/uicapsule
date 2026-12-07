import { mcp } from "@orpc/mcp";
import { os } from "@orpc/server";
import {
  referenceRefSchema,
  createReferenceSchema,
  prepareReferenceSchema,
} from "@repo/contract/reference/reference-schema";
import {
  buildReference,
  createReference,
  getReference,
  listReferences,
  prepareReference,
  removeReference,
} from "@repo/service/reference/reference-service";
import type { Publisher } from "@repo/service/component/component-publish";

import { SIGN_IN_NOTE, uploadCommand } from "#/lib/agent/mcp-publish.ts";

const reads = { destructiveHint: false, openWorldHint: false, readOnlyHint: true };
const writes = { destructiveHint: false, openWorldHint: false };

/** The reference tools, for the account `account` returns (it throws when nobody is signed in). */
export const referenceTools = (account: () => Publisher) => ({
  build_reference: os
    .meta(
      mcp.tool({
        annotations: { ...writes, idempotentHint: false, openWorldHint: true },
        description: `${SIGN_IN_NOTE} Have the UICapsule agent build one of the account's references and publish it, private, into the account; it counts against the account's monthly agent builds. For an admin it builds the reference into a pull request on the UICapsule repository instead, with no monthly limit. get_reference shows its progress, and the pull request once it is open. Only when the user asks the UICapsule agent to build it rather than you.`,
        title: "Build reference",
      }),
    )
    .input(referenceRefSchema)
    .handler(async ({ input }) => await buildReference(account(), input.id)),

  delete_reference: os
    .meta(
      mcp.tool({
        annotations: { destructiveHint: true, idempotentHint: false, openWorldHint: false },
        description: `${SIGN_IN_NOTE} Delete one reference and its files for good.`,
        title: "Delete reference",
      }),
    )
    .input(referenceRefSchema)
    .handler(async ({ input }) => await removeReference(account(), input.id)),

  get_reference: os
    .meta(
      mcp.tool({
        annotations: reads,
        description: `${SIGN_IN_NOTE} Get one reference: its name, note, links, the page it came from with the element's selector and HTML when there is one, its build status, and the URL of each file (screenshots and videos). Open the files to see what to build.`,
        title: "Get reference",
      }),
    )
    .input(referenceRefSchema)
    .handler(async ({ input }) => await getReference(account(), input.id)),

  save_reference: os
    .meta(
      mcp.tool({
        annotations: { ...writes, idempotentHint: false },
        description: `${SIGN_IN_NOTE} Save a reference once start_reference's uploads are done: what the user saw, their note, links to where they saw it, and the page it came from. It goes into the account's references. Returns the saved reference.`,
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

  list_references: os
    .meta(
      mcp.tool({
        annotations: reads,
        description: `${SIGN_IN_NOTE} List this account's references, newest first: id, name, note, page address, first file's URL and build status. Call get_reference for the rest.`,
        title: "List references",
      }),
    )
    .handler(async () => {
      const references = await listReferences(account());

      return references.map(({ build, createdAt, description, files, id, name, source }) => ({
        build: build?.status ?? "saved",
        createdAt,
        description,
        id,
        name,
        pageUrl: source?.url ?? null,
        preview: files[0]?.url ?? null,
      }));
    }),
});
