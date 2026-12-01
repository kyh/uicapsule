import "server-only";
import { captureOwnerKey } from "@repo/contract/capture/capture-schema";
import { componentUserKey } from "@repo/contract/component/component-schema";

import { deletePrefix } from "../storage/blob.ts";

/** Deletes every file an account stored: its component builds and its captures. */
export const deleteAccountFiles = async (userId: string) => {
  await Promise.all([
    deletePrefix(componentUserKey(userId)),
    deletePrefix(captureOwnerKey(userId)),
  ]);
};
