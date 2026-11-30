import "server-only";
import { bookmarkUserKey } from "@repo/contract/bookmark/bookmark-schema";
import { ugcUserKey } from "@repo/contract/ugc/ugc-schema";

import { deletePrefix } from "../storage/blob";

/** Deletes every file an account stored: its published builds and its saved captures. */
export const deleteAccountFiles = async (userId: string) => {
  await Promise.all([deletePrefix(ugcUserKey(userId)), deletePrefix(bookmarkUserKey(userId))]);
};
