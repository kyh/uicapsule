import { z } from "zod";

const oauth = { scopes: ["openid", "offline_access"], type: "oauth2" } as const;

/** `_meta` of a tool that only runs signed in, so ChatGPT offers to link the account for it. */
export const signInRequired = { securitySchemes: [oauth] };

/** `_meta` of a tool anyone can call that also reaches the account's own data once signed in. */
export const signInOptional = { securitySchemes: [{ type: "noauth" } as const, oauth] };

const SIGN_IN_TEXT = "Sign in to UICapsule to continue";

const singleCall = z.object({ id: z.union([z.string(), z.number()]) });

const withReason = (challenge: string) =>
  [
    challenge,
    ...(/\berror=/u.test(challenge) ? [] : ['error="invalid_token"']),
    ...(/\berror_description=/u.test(challenge) ? [] : [`error_description="${SIGN_IN_TEXT}"`]),
  ].join(", ");

/**
 * Repeats a 401's `WWW-Authenticate` challenge in its body, as the tool result ChatGPT opens its
 * sign-in from. Status and headers stay, since every other client signs in from those. A response
 * that carries no challenge, or answers no single call, is returned as it is.
 */
export const withSignInResult = async (request: Request, response: Response) => {
  const challenge = response.headers.get("www-authenticate");

  if (response.status !== 401 || challenge === null) {
    return response;
  }

  const call = singleCall.safeParse(await request.json().catch(() => null));

  if (!call.success) {
    return response;
  }

  const headers = new Headers(response.headers);
  headers.delete("content-length");

  return Response.json(
    {
      id: call.data.id,
      jsonrpc: "2.0",
      result: {
        _meta: { "mcp/www_authenticate": [withReason(challenge)] },
        content: [{ text: SIGN_IN_TEXT, type: "text" }],
        isError: true,
      },
    },
    { headers, status: response.status },
  );
};
