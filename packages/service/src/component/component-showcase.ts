import "server-only";
import {
  COMPONENT_SOURCE_DIR,
  componentBuildKey,
  componentPath,
} from "@repo/contract/component/component-schema";

import { listPathnames } from "../storage/blob.ts";
import {
  findPublishedComponent,
  listPublicComponents,
  listVisibleComponents,
} from "./component-store.ts";
import { previewUrl } from "./preview-key.ts";

interface PublicComponent {
  description: string;
  handle: string;
  name: string;
  path: string;
  slug: string;
  tags: string[];
  updatedAt: Date;
}

/** Every public component under `/u/<handle>`, newest first. */
export const publicComponents = async (handle: string) => {
  const rows = await listPublicComponents(handle);

  return rows.map(
    ({ component }) =>
      ({
        description: component.description,
        handle,
        name: component.name,
        path: componentPath(handle, component.slug),
        slug: component.slug,
        tags: component.tags,
        updatedAt: component.updatedAt,
      }) satisfies PublicComponent,
  );
};

interface VisibleComponent extends PublicComponent {
  previewUrl: string;
  visibility: "private" | "public";
}

/**
 * Every component `viewerId` may find, newest first: every account's public components, and the
 * viewer's own private ones with their keyed preview link. Nobody signed in finds only public ones.
 */
export const visibleComponents = async (viewerId: string | null) => {
  const rows = await listVisibleComponents(viewerId);

  return await Promise.all(
    rows
      .flatMap(({ component, handle }) => (handle === null ? [] : [{ component, handle }]))
      .map(
        async ({ component, handle }) =>
          ({
            description: component.description,
            handle,
            name: component.name,
            path: componentPath(handle, component.slug),
            previewUrl: await previewUrl(component, handle, component.slug),
            slug: component.slug,
            tags: component.tags,
            updatedAt: component.updatedAt,
            visibility: component.visibility,
          }) satisfies VisibleComponent,
      ),
  );
};

/**
 * One component and its source files' Blob keys, when `viewerId` may see it: a public one for
 * anyone, a private one only for its owner. Null otherwise, so a private component is never told
 * apart from a missing one.
 */
export const visibleComponent = async (handle: string, slug: string, viewerId: string | null) => {
  const found = await findPublishedComponent(handle, slug);

  if (!found || (found.visibility !== "public" && found.userId !== viewerId)) {
    return null;
  }

  const sourceKey = `${componentBuildKey(found.userId, slug, found.build)}/${COMPONENT_SOURCE_DIR}`;
  const source = await listPathnames(sourceKey).catch(() => []);

  return {
    description: found.description,
    handle,
    name: found.name,
    path: componentPath(handle, slug),
    previewUrl: await previewUrl(found, handle, slug),
    slug,
    source: source.map((key) => ({ key, path: key.slice(sourceKey.length + 1) })),
    tags: found.tags,
    updatedAt: found.updatedAt,
    visibility: found.visibility,
  };
};

/**
 * One public component and its source files' Blob keys, or null when there is none or it is
 * private. A private component is only ever shown through its owner's preview link.
 */
export const publicComponent = async (handle: string, slug: string) =>
  await visibleComponent(handle, slug, null);
