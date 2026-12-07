import { ORPCError } from "@orpc/server";
import type { Publisher } from "@repo/service/component/component-publish";
import { z } from "zod";

import { referenceTools } from "./reference-tools.ts";
import { publishTools } from "./publish-tools.ts";

/**
 * Every tool that acts for an account (publishing, references), for the signed-in account or for
 * nobody. A call without an account is refused, but the route answers one without a token with a
 * sign-in challenge before it ever reaches a handler.
 */
export const accountTools = (signedIn: Publisher | null) => {
  const account = () => {
    if (!signedIn) {
      throw new ORPCError("UNAUTHORIZED", { message: "Sign in to use your account." });
    }

    return signedIn;
  };

  return { ...publishTools(account), ...referenceTools(account) };
};

const names = new Set(Object.keys(accountTools(null)));

const toolCall = z.object({
  method: z.literal("tools/call"),
  params: z.object({ name: z.string() }),
});

/** Whether a request calls an account tool, so the route can ask for a token before it reads one. */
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

    return call.success && names.has(call.data.params.name);
  });
};
