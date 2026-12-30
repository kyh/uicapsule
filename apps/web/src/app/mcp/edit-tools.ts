import { mcp } from "@orpc/mcp";
import { os } from "@orpc/server";
import { updateReferenceSchema } from "@repo/contract/reference/reference-schema";
import { changeVisibility, unpublish } from "@repo/service/build/build-publish";
import type { AccountHolder } from "@repo/service/account/account-holder";
import { removeReference, updateReference } from "@repo/service/reference/reference-service";
import { z } from "zod";

import { destroys, openWorld } from "#/lib/agent/mcp-annotations.ts";
import { parseEntryId } from "#/lib/agent/mcp-catalog.ts";
import { toolError } from "#/lib/agent/mcp-guidance.ts";
import { SIGN_IN_NOTE } from "#/lib/agent/mcp-publish.ts";
import { signInRequired } from "#/lib/agent/mcp-sign-in.ts";

const ID_HELP =
  'The id field of a search_ui result: a reference\'s "ref_" id, or "@<username>/<slug>" for one of the account\'s own published components.';

const ownTarget = (publisher: AccountHolder, id: string) => {
  const target = parseEntryId(id);

  if (target.kind === "gallery") {
    throw toolError(
      "FORBIDDEN",
      `${id} is a gallery component, which no account can change.`,
      "Only the account's own references and published components change. Tell the person.",
    );
  }

  if (target.kind === "published" && target.handle !== publisher.username) {
    throw toolError(
      "NOT_FOUND",
      `No component of this account is named ${id}`,
      "Use search_ui with mineOnly: true to find the account's own ids, then call again with one.",
    );
  }

  return target;
};

const updateInput = updateReferenceSchema.omit({ id: true }).extend({
  id: z.string().min(1).describe(ID_HELP),
  visibility: z
    .enum(["private", "public"])
    .optional()
    .describe(
      "public puts it on the user's profile and in everyone's search; private leaves a reference to the user alone, and a published component reachable only by its keyed preview link.",
    ),
});

/** Changing and removing the account's own UI, references and published components alike, by id. */
export const editTools = (account: () => AccountHolder) => ({
  delete_ui: os
    .meta(
      mcp.tool({
        _meta: signInRequired,
        annotations: { ...destroys, idempotentHint: false },
        description: `${SIGN_IN_NOTE} Delete one of the account's own UI for good: a reference with its files, or a published component with every build of it (its preview URL stops working and the slug is free again). Only when the user asks to remove it.`,
        title: "Delete UI",
      }),
    )
    .input(z.object({ id: z.string().min(1).describe(ID_HELP) }))
    .handler(async ({ input }) => {
      const publisher = account();
      const target = ownTarget(publisher, input.id);

      if (target.kind === "reference") {
        return await removeReference(publisher, target.id);
      }

      return await unpublish(publisher, target.slug);
    }),

  update_ui: os
    .meta(
      mcp.tool({
        _meta: signInRequired,
        annotations: { ...destroys, ...openWorld, idempotentHint: true },
        description: `${SIGN_IN_NOTE} Change one of the account's own UI. A reference's name, note, tags, author or visibility: a field left out stays as it is, and tags replace its tags. A public reference shows anyone its files, name, note, tags, author, links and page address, never the captured HTML, selector or styles. A published component's visibility: public lists it on the user's profile, private hides it behind its keyed link; publish again to change anything else. Make something public only when the user asks for that. Only when the user asks, or to tag references they asked you to organize.`,
        title: "Update UI",
      }),
    )
    .input(updateInput)
    .handler(async ({ input }) => {
      const publisher = account();
      const { id, visibility, ...fields } = input;
      const target = ownTarget(publisher, id);

      if (target.kind === "reference") {
        return await updateReference(publisher, { ...fields, id: target.id, visibility });
      }

      const fieldsGiven = Object.values(fields).some((value) => value !== undefined);

      if (visibility === undefined || fieldsGiven) {
        throw toolError(
          "BAD_REQUEST",
          "Only a published component's visibility changes here.",
          "Call again with only id and visibility; to change its name, note or tags, publish it again with publish_ui.",
        );
      }

      return await changeVisibility(publisher, target.slug, visibility);
    }),
});
