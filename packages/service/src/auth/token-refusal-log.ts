import { isAPIError } from "better-auth/api";
import { z } from "zod";

const TOKEN_PATH = "/oauth2/token";

const refusalSchema = z.object({ error: z.string(), error_description: z.string().optional() });

const tokenRequestSchema = z.object({
  client_id: z.string().optional(),
  grant_type: z.string().optional(),
});

/**
 * Logs why a token request was refused: the client only shows its person that sign-in failed.
 * Never logs the request's code, verifier, token or signature.
 */
export const logRefusedToken = (ctx: {
  body?: unknown;
  context: { returned?: unknown };
  path?: string;
}) => {
  const { returned } = ctx.context;

  if (ctx.path !== TOKEN_PATH || !isAPIError(returned)) {
    return;
  }

  const refusal = refusalSchema.safeParse(returned.body).data;
  const request = tokenRequestSchema.safeParse(ctx.body).data;

  console.warn(
    `[oauth] token refused: ${JSON.stringify({
      client: request?.client_id?.slice(0, 200),
      error: refusal?.error,
      grant: request?.grant_type?.slice(0, 100),
      reason: refusal?.error_description,
      status: returned.statusCode,
    })}`,
  );
};
