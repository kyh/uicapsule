import "server-only";
import { BUNDLE_SOURCE_DIR, buildPath } from "@repo/contract/build/build-schema";

import { listPathnames } from "../storage/blob.ts";
import { ownBuildView } from "./build-publish.ts";
import { findPublishedBuild, listPublicBuilds, listVisibleBuilds } from "./build-store.ts";
import { previewUrl } from "./preview-key.ts";

/** Every public build under `/u/<handle>`, newest first. */
export const publicBuilds = async (handle: string) => {
  const rows = await listPublicBuilds(handle);

  return await Promise.all(rows.map(async (row) => await ownBuildView(handle, row)));
};

/**
 * Every build `viewerId` may find, newest first: every account's public ones, and the viewer's own
 * private ones with their keyed preview link, or with `ids` only those of them. Nobody signed in
 * finds only public ones.
 */
export const visibleBuilds = async (viewerId: string | null, ids?: string[]) => {
  const rows = await listVisibleBuilds(viewerId, ids);

  return await Promise.all(
    rows.flatMap(({ handle, ...row }) =>
      handle === null
        ? []
        : [ownBuildView(handle, row).then((view) => ({ ...view, id: row.build.id }))],
    ),
  );
};

/**
 * One build, its source files' Blob keys and the references it was made from that `viewerId` may
 * see, when `viewerId` may see it: a public one for anyone, a private one only for its owner. Null
 * otherwise, so a private build is never told apart from a missing one.
 */
export const visibleBuild = async (handle: string, slug: string, viewerId: string | null) => {
  const found = await findPublishedBuild(handle, slug, viewerId);

  if (!found || (found.visibility !== "public" && found.userId !== viewerId)) {
    return null;
  }

  const sourceKey = `${found.bundleKey}/${BUNDLE_SOURCE_DIR}`;
  const source = await listPathnames(sourceKey).catch(() => []);

  return {
    description: found.description,
    handle,
    name: found.name,
    path: buildPath(handle, slug),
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
 * One public build and its source files' Blob keys, or null when there is none or it is private. A
 * private build is only ever shown through its owner's preview link.
 */
export const publicBuild = async (handle: string, slug: string) =>
  await visibleBuild(handle, slug, null);
