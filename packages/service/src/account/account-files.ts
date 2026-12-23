import "server-only";
import { referenceOwnerKey } from "@repo/contract/reference/reference-schema";
import { componentUserKey } from "@repo/contract/component/component-schema";

import { env } from "../env.ts";
import { deletePrefix } from "../storage/blob.ts";

/**
 * Deletes every file an account stored: its component builds and its references. Outside production
 * a missing Blob token means nothing was ever uploaded, so there is nothing to delete; in production
 * it throws, which keeps the account rather than orphan its files.
 */
export const deleteAccountFiles = async (userId: string) => {
  if (env.BLOB_READ_WRITE_TOKEN === undefined && env.NODE_ENV !== "production") {
    return;
  }

  await Promise.all([
    deletePrefix(componentUserKey(userId)),
    deletePrefix(referenceOwnerKey(userId)),
  ]);
};

/**
 * Sweeps a deleted account's files once more, for an upload that landed while the first sweep ran.
 * The account is already gone, so a failure is logged for someone to finish by hand, not thrown.
 */
export const sweepDeletedAccountFiles = async (userId: string) => {
  try {
    await deleteAccountFiles(userId);
  } catch (error) {
    console.error("[account-files] files may be left for deleted account", userId, error);
  }
};
