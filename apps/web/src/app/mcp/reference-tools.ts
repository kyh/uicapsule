import { mcp } from "@orpc/mcp";
import { os } from "@orpc/server";
import type { Reference } from "@repo/contract/reference/reference-contract";
import {
  REFERENCE_SEARCH_MAX,
  referenceRefSchema,
  createReferenceSchema,
  prepareReferenceSchema,
  searchReferencesSchema,
  updateReferenceSchema,
} from "@repo/contract/reference/reference-schema";
import {
  buildReference,
  createReference,
  getReference,
  prepareReference,
  removeReference,
  searchReferences,
  updateReference,
} from "@repo/service/reference/reference-service";
import type { Publisher } from "@repo/service/component/component-publish";
import { z } from "zod";

import { SIGN_IN_NOTE, uploadCommand } from "#/lib/agent/mcp-publish.ts";

const summaryOf = ({
  author,
  build,
  createdAt,
  description,
  files,
  id,
  name,
  source,
  tags,
}: Reference) => ({
  author: author === null || author.name === "" ? null : author.name,
  build: build?.status ?? "saved",
  createdAt,
  description,
  hasSpec: source?.spec !== null && source?.spec !== undefined,
  id,
  name,
  pageUrl: source?.url ?? null,
  preview: files[0]?.url ?? null,
  tags,
});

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
        description: `${SIGN_IN_NOTE} Get one reference: its name, note, tags, who made the original, links, the page it came from with the element's selector, HTML and spec (computed styles of it and its children, the rules that change it on hover, focus or press, its keyframes, custom properties and fonts) when an element was picked, its build status, and the URL of each file. Its screenshots come back as images to look at; a video comes as a URL, with the screenshot as its still.`,
        title: "Get reference",
      }),
    )
    .input(referenceRefSchema)
    .handler(async ({ input }) => await getReference(account(), input.id)),

  save_reference: os
    .meta(
      mcp.tool({
        annotations: { ...writes, idempotentHint: false },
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

  list_references: os
    .meta(
      mcp.tool({
        annotations: reads,
        description: `${SIGN_IN_NOTE} List this account's references, newest first: id, name, note, tags, author, page address, first file's URL and build status. Call search_references to find ones by words or tags, get_reference for the rest of one.`,
        title: "List references",
      }),
    )
    .input(
      z.object({
        limit: z
          .int()
          .min(1)
          .max(REFERENCE_SEARCH_MAX)
          .default(20)
          .describe(
            `Most references to return, from 1 to ${REFERENCE_SEARCH_MAX}. Defaults to 20.`,
          ),
      }),
    )
    .handler(async ({ input }) => {
      const { references, tags, total } = await searchReferences(account(), input);

      return { references: references.map(summaryOf), tags, total };
    }),

  search_references: os
    .meta(
      mcp.tool({
        annotations: reads,
        description: `${SIGN_IN_NOTE} Search the user's saved references, the interfaces and motion they chose as their taste, by what they are or do: each word matches names, tags, notes, authors and page addresses, best match first. Use it before building UI the user may have saved something like ("the pickers I saved", "my onboarding refs"), then get_reference for the ones to follow. Returns every tag the account uses, so you can filter by one.`,
        title: "Search references",
      }),
    )
    .input(
      searchReferencesSchema.extend({
        query: searchReferencesSchema.shape.query.describe(
          'Words for what the reference is or does, e.g. "date picker" or "scroll reveal". Omit it to list by tags alone, newest first.',
        ),
        tags: searchReferencesSchema.shape.tags.describe(
          "Only references carrying every one of these tags, as list_references or a previous search returns them.",
        ),
      }),
    )
    .handler(async ({ input }) => {
      const { references, tags, total } = await searchReferences(account(), input);

      return {
        guidance:
          references.length === 0
            ? "Nothing saved matched. Try fewer or other words, drop tags, or search_components for UICapsule's own gallery."
            : undefined,
        references: references.map(summaryOf),
        tags,
        total,
      };
    }),

  update_reference: os
    .meta(
      mcp.tool({
        annotations: { ...writes, idempotentHint: true },
        description: `${SIGN_IN_NOTE} Change a saved reference's name, note, tags or author. A field left out stays as it is; tags replace the reference's tags. Only when the user asks, or to tag references they asked you to organize.`,
        title: "Update reference",
      }),
    )
    .input(updateReferenceSchema)
    .handler(async ({ input }) => await updateReference(account(), input)),
});
