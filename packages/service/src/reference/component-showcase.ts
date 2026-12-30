import "server-only";
import { BUNDLE_SOURCE_DIR, componentPath } from "@repo/contract/reference/component-schema";

import { listPathnames } from "../storage/blob.ts";
import { ownComponentView } from "./component-publish.ts";
import {
  findPublishedComponent,
  listPublicComponents,
  listVisibleComponents,
} from "./component-store.ts";
import { previewUrl } from "./preview-key.ts";

/** Every public component under `/u/<handle>`, newest first. */
export const publicComponents = async (handle: string) => {
  const rows = await listPublicComponents(handle);

  return await Promise.all(rows.map(async (row) => await ownComponentView(handle, row)));
};

/**
 * Every component `viewerId` may find, newest first: every account's public ones, and the viewer's own
 * private ones with their keyed preview link, or with `ids` only those of them. Nobody signed in
 * finds only public ones.
 */
export const visibleComponents = async (viewerId: string | null, ids?: string[]) => {
  const rows = await listVisibleComponents(viewerId, ids);

  return await Promise.all(
    rows.flatMap(({ handle, ...row }) =>
      handle === null
        ? []
        : [ownComponentView(handle, row).then((view) => ({ ...view, id: row.component.id }))],
    ),
  );
};

/**
 * One component, its source files' Blob keys and the references it was made from that `viewerId` may
 * see, when `viewerId` may see it: a public one for anyone, a private one only for its owner. Null
 * otherwise, so a private component is never told apart from a missing one.
 */
export const visibleComponent = async (handle: string, slug: string, viewerId: string | null) => {
  const found = await findPublishedComponent(handle, slug, viewerId);

  if (!found || (found.visibility !== "public" && found.userId !== viewerId)) {
    return null;
  }

  const sourceKey = `${found.bundleKey}/${BUNDLE_SOURCE_DIR}`;
  const source = await listPathnames(sourceKey).catch(() => []);

  return {
    description: found.description,
    handle,
    name: found.name,
    path: componentPath(handle, slug),
    previewUrl: await previewUrl(found, handle, slug),
    references: found.references,
    slug,
    source: source.map((key) => ({ key, path: key.slice(sourceKey.length + 1) })),
    tags: found.tags,
    updatedAt: found.updatedAt ?? found.createdAt,
    visibility: found.visibility,
  };
};

/**
 * One public component and its source files' Blob keys, or null when there is none or it is private. A
 * private component is only ever shown through its owner's preview link.
 */
export const publicComponent = async (handle: string, slug: string) =>
  await visibleComponent(handle, slug, null);
