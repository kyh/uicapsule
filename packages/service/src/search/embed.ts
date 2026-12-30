import "server-only";
import { getContext } from "@vercel/oidc";
import { z } from "zod";

import { env } from "../env.ts";

export const embeddingModel = "text-embedding-3-small";

const DIMENSIONS = 256;

/** What a Gateway client runs on. */
export interface GatewayAccess {
  fetch: typeof fetch;
  /** Read on every call: on Vercel the OIDC token arrives with each request. */
  token: () => string;
}

/** The AI Gateway credential of this request, or an empty string where none is set up. */
export const gatewayToken = () =>
  [
    env.AI_GATEWAY_API_KEY,
    getContext().headers?.["x-vercel-oidc-token"],
    env.VERCEL_OIDC_TOKEN,
  ].find(Boolean) ?? "";

/** Posts one JSON body to the AI Gateway and answers its JSON, or throws. */
export const postToGateway = async (
  send: typeof fetch,
  endpoint: "decisions" | "embeddings" | "responses",
  key: string,
  body: string,
  timeout: number,
) => {
  const response = await send(`https://ai-gateway.vercel.sh/v1/${endpoint}`, {
    body,
    cache: "no-store",
    headers: new Headers({
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    }),
    method: "POST",
    signal: AbortSignal.timeout(timeout),
  });

  if (!response.ok) {
    throw new Error(`AI Gateway HTTP ${response.status}`);
  }

  const data: unknown = await response.json();

  return data;
};

/**
 * Embeds texts with the one model the index and its queries share, in order, or answers nothing
 * without a credential. `query` gives up sooner, for a person who is waiting.
 */
export const createEmbedder =
  ({ fetch: send, token }: GatewayAccess) =>
  async (input: string[], query = false) => {
    const key = token();

    if (!key || !input.length) {
      return [];
    }

    const response = await postToGateway(
      send,
      "embeddings",
      key,
      JSON.stringify({
        dimensions: DIMENSIONS,
        encoding_format: "float",
        input,
        model: `openai/${embeddingModel}`,
      }),
      query ? 2200 : 30_000,
    );

    const { data } = z
      .object({
        data: z
          .array(
            z.object({
              embedding: z.array(z.number()).length(DIMENSIONS),
              index: z.number().int(),
            }),
          )
          .length(input.length),
      })
      .parse(response);

    return data
      .toSorted((a, b) => a.index - b.index)
      .map((item, i) => {
        if (item.index !== i) {
          throw new Error("Invalid OpenAI embedding index");
        }

        return item.embedding;
      });
  };

export type Embed = ReturnType<typeof createEmbedder>;
