import "server-only";

import {
  findPublicReference,
  listOthersReferences,
  listOwnReferences,
  listPublicReferences,
} from "./reference-store.ts";
import { publicReferenceView, referenceView } from "./reference-view.ts";

/** Every public reference under `/u/<handle>`, newest first. */
export const publicReferences = async (handle: string) => {
  const records = await listPublicReferences(handle);

  return records.map(publicReferenceView);
};

/** Every public reference other accounts than `viewerId` keep, newest first, or with `ids` only those of them. */
export const othersReferences = async (viewerId: string | null, ids?: string[]) => {
  const records = await listOthersReferences(viewerId, ids);

  return records.map(publicReferenceView);
};

/**
 * Those of `ids` that `viewerId` may see: the viewer's own whole, anyone else's public ones as
 * `publicReference` reads them.
 */
export const visibleReferences = async (viewerId: string | null, ids: string[]) => {
  if (ids.length === 0) {
    return { others: [], own: [] };
  }

  const [own, others] = await Promise.all([
    viewerId === null ? [] : listOwnReferences(viewerId, ids),
    othersReferences(viewerId, ids),
  ]);

  return { others, own: own.map(referenceView) };
};

/** One public reference, or null when there is none by this id or it is private. */
export const publicReference = async (id: string) => {
  const record = await findPublicReference(id);

  return record ? publicReferenceView(record) : null;
};
