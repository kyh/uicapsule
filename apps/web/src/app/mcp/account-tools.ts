import { ORPCError } from "@orpc/server";
import type { AccountHolder } from "@repo/service/account/account-holder";
import { referenceIdSchema } from "@repo/contract/reference/reference-schema";
import { z } from "zod";

import { editTools } from "./edit-tools.ts";
import { referenceTools } from "./reference-tools.ts";
import { publishTools } from "./publish-tools.ts";
import { uploadTools } from "./upload-tools.ts";

/**
 * Every tool that acts for an account (publishing, references), for the signed-in account or for
 * nobody. A call without an account is refused, but the route answers one without a token with a
 * sign-in challenge before it ever reaches a handler.
 */
export const accountTools = (signedIn: AccountHolder | null) => {
  const account = () => {
    if (!signedIn) {
      throw new ORPCError("UNAUTHORIZED", { message: "Sign in to use your account." });
    }

    return signedIn;
  };

  return {
    ...uploadTools(account),
    ...publishTools(account),
    ...referenceTools(account),
    ...editTools(account),
  };
};

const names = new Set(Object.keys(accountTools(null)));

const toolCall = z.object({
  method: z.literal("tools/call"),
  params: z.object({ arguments: z.looseObject({}).optional(), name: z.string() }),
});

const askedArguments = z.looseObject({
  id: z.unknown().optional(),
  kind: z.unknown().optional(),
  mineOnly: z.unknown().optional(),
});

const needsAccount = ({ arguments: input = {}, name }: z.infer<typeof toolCall>["params"]) => {
  const asked = askedArguments.parse(input);

  return (
    names.has(name) ||
    (name === "get_ui_details" && referenceIdSchema.safeParse(asked.id).success) ||
    (name === "search_ui" && (asked.kind === "reference" || asked.mineOnly === true))
  );
};

/** Whether a request calls for the account, so the route can ask for a token before it reads one. */
export const callsAccountTool = async (request: Request) => {
  if (request.method !== "POST") {
    return false;
  }

  const body: unknown = await request
    .clone()
    .json()
    .catch(() => null);

  return (Array.isArray(body) ? body : [body]).some((message) => {
    const call = toolCall.safeParse(message);

    return call.success && needsAccount(call.data.params);
  });
};
