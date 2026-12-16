import type { SandboxNetworkPolicy } from "eve/sandbox";

const BLOB_API_HOST = "blob.vercel-storage.com";

const READ_WRITE_TOKEN = /^vercel_blob_rw_(?<storeId>[A-Za-z0-9]+)_[A-Za-z0-9]+$/u;

/**
 * What a sandbox needs to write the assets Blob store without holding its token: env pointing
 * `@vercel/blob` at the Blob API host with a placeholder token (it reads only the store id from
 * it), and the network rule that swaps in the real token at the sandbox firewall. Null when
 * `token` is no store read-write token, as in a local run without one.
 */
export const blobAccess = (token: string) => {
  const storeId = READ_WRITE_TOKEN.exec(token)?.groups?.storeId;

  if (storeId === undefined) {
    return null;
  }

  return {
    allow: {
      [BLOB_API_HOST]: [{ transform: [{ headers: { authorization: `Bearer ${token}` } }] }],
    },
    env: {
      BLOB_READ_WRITE_TOKEN: `vercel_blob_rw_${storeId}_placeholder`,
      VERCEL_BLOB_API_URL: `https://${BLOB_API_HOST}`,
    },
  };
};

/** A session's Blob access, or null for one that gets none. */
export type BlobAccess = ReturnType<typeof blobAccess>;

/**
 * A sandbox's network policy: every host let through untouched, so the agent reaches the npm
 * registry, the public repo, fonts and whatever a reference links to, plus the Blob store's
 * credential when the session may hold it.
 */
export const sandboxNetworkPolicy = (blob: BlobAccess) =>
  ({ allow: { "*": [], ...blob?.allow } }) satisfies SandboxNetworkPolicy;
