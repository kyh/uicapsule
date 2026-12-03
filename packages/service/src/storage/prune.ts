import "server-only";
import { listCaptureKeys } from "../capture/capture-store.ts";
import { listKeptBuildKeys } from "../component/component-store.ts";
import { deletePathnames, listBlobs } from "./blob.ts";
import { orphanedBlobs } from "./orphans.ts";

const GRACE_MS = 24 * 60 * 60 * 1000;

/**
 * Deletes uploads nothing points at once they are a day old: component builds that were never
 * published or were replaced, and capture files whose save never finished or whose capture is gone.
 */
export const pruneStorage = async (now = new Date()) => {
  const cutoff = new Date(now.getTime() - GRACE_MS);

  const [components, captures, keptBuilds, keptCaptures] = await Promise.all([
    listBlobs("components"),
    listBlobs("captures"),
    listKeptBuildKeys(),
    listCaptureKeys(),
  ]);

  const orphans = [
    ...orphanedBlobs(components, { cutoff, depth: 4, keep: keptBuilds }),
    ...orphanedBlobs(captures, { cutoff, depth: 3, keep: keptCaptures }),
  ];

  await deletePathnames(orphans);

  return { deleted: orphans.length };
};
