import { ORPCError } from "@orpc/server";
import type { AccountHolder } from "@repo/service/account/account-holder";
import { referenceIdSchema } from "@repo/contract/reference/reference-schema";
import { publicReference } from "@repo/service/reference/reference-showcase";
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
  mineOnly: z.unknown().optional(),
});

const isShared = async (id: string) => (await publicReference(id)) !== null;

const needsAccount = async (
  { arguments: input = {}, name }: z.infer<typeof toolCall>["params"],
  shared: typeof isShared,
) => {
  const asked = askedArguments.parse(input);

  if (name === "get_ui_details") {
    const id = referenceIdSchema.safeParse(asked.id);

    return id.success && !(await shared(id.data));
  }

  return names.has(name) || (name === "search_ui" && asked.mineOnly === true);
};

/**
 * Whether a request calls for the account, so the route can ask for a token before it reads one. A
 * public capture opens for anyone; any other might be the account's own, so its id asks for one.
 */
export const callsAccountTool = async (request: Request, shared = isShared) => {
  if (request.method !== "POST") {
    return false;
  }

  const body: unknown = await request
    .clone()
    .json()
    .catch(() => null);

  const needed = await Promise.all(
    (Array.isArray(body) ? body : [body]).map(async (message) => {
      const call = toolCall.safeParse(message);

      return call.success && (await needsAccount(call.data.params, shared));
    }),
  );

  return needed.includes(true);
};
