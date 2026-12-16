import { lookup as dnsLookup } from "node:dns/promises";
import type { LookupAddress, LookupOptions } from "node:dns";
import { isIP } from "node:net";
import type { LookupFunction } from "node:net";
import { Agent, fetch as undiciFetch } from "undici";

import { notPublic, publicAddresses } from "./public-address.ts";
import type { Lookup } from "./public-address.ts";

/** What reading a link needs of a response: what both fetch's and undici's `Response` are. */
export interface PublicResponse {
  readonly body: ReadableStream<Uint8Array> | null;
  readonly headers: { get: (name: string) => string | null };
  readonly ok: boolean;
  readonly status: number;
}

/** Sends one request of a link's read, following no redirect: the reader checks each hop. */
export type Send = (
  url: URL,
  init: { headers: Record<string, string>; redirect: "manual"; signal: AbortSignal },
) => Promise<PublicResponse>;

/** Resolves through the system resolver, every address. */
export const systemLookup: Lookup = async (hostname) => await dnsLookup(hostname, { all: true });

const usableAddresses = async (hostname: string, family: LookupOptions["family"]) => {
  const checked = await publicAddresses(hostname, systemLookup);

  const usable = checked
    .map(({ address }) => ({ address, family: isIP(address) }))
    .filter((address) => family === undefined || family === 0 || address.family === family);

  if (usable.length === 0) {
    throw notPublic();
  }

  return usable;
};

type Answer =
  | { addresses: LookupAddress[]; error: null }
  | { addresses: []; error: NodeJS.ErrnoException };

const answerOf = async (hostname: string, family: LookupOptions["family"]) => {
  try {
    return { addresses: await usableAddresses(hostname, family), error: null } satisfies Answer;
  } catch (error) {
    return {
      addresses: [],
      error: error instanceof Error ? error : notPublic(),
    } satisfies Answer;
  }
};

const replyOf = ({ addresses, error }: Answer, all: boolean) => {
  const [first] = addresses;

  if (error !== null || first === undefined) {
    return { address: [], error: error ?? notPublic(), family: undefined };
  }

  return all
    ? { address: addresses, error: null, family: undefined }
    : { address: first.address, error: null, family: first.family };
};

// oxlint-disable-next-line promise/prefer-await-to-callbacks -- node:net's lookup contract answers through a callback
const pinnedLookup: LookupFunction = (hostname, options, callback) => {
  const answer = async () => {
    const { address, error, family } = replyOf(
      await answerOf(hostname, options.family),
      options.all === true,
    );

    // oxlint-disable-next-line promise/prefer-await-to-callbacks -- the same contract
    callback(error, address, family);
  };

  void answer();
};

interface ChunkReader {
  cancel: () => Promise<void>;
  read: () => Promise<{ done: boolean; value?: unknown }>;
}

const bytesOf = (reader: ChunkReader) =>
  new ReadableStream<Uint8Array>(
    {
      cancel: async () => {
        await reader.cancel();
      },
      pull: async (controller) => {
        const { done, value } = await reader.read();

        if (done) {
          controller.close();
        } else if (value instanceof Uint8Array) {
          controller.enqueue(value);
        } else {
          controller.error(new TypeError("The response body is not a byte stream"));
        }
      },
    },
    { highWaterMark: 0 },
  );

const pinned = { dispatcher: new Agent({ connect: { lookup: pinnedLookup } }) };

/**
 * Sends over a connection whose resolver hands the socket only addresses it has just checked as
 * public, so a host that answers a public address to `checkUrl` and a private one to the
 * connection (DNS rebinding) still can't reach the server's network. Only the address is resolved
 * there, so TLS keeps the URL's hostname for SNI and the certificate.
 */
export const pinnedSend: Send = async (url, init) => {
  const response = await undiciFetch(url, { ...init, dispatcher: pinned.dispatcher });

  return {
    body: response.body === null ? null : bytesOf(response.body.getReader()),
    headers: response.headers,
    ok: response.ok,
    status: response.status,
  } satisfies PublicResponse;
};
