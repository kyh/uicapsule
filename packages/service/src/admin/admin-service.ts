import "server-only";

import { ownBuildView } from "../build/build-publish.ts";
import { listAllBuilds } from "../build/build-store.ts";

/** Every account's published builds, newest first. */
export const listAllBuildViews = async () => {
  const rows = await listAllBuilds();

  return await Promise.all(
    rows.flatMap(({ handle, ...row }) => (handle === null ? [] : [ownBuildView(handle, row)])),
  );
};
