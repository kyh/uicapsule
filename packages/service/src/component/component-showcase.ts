import "server-only";
import {
  COMPONENT_SOURCE_DIR,
  componentBuildKey,
  componentPath,
} from "@repo/contract/component/component-schema";

import { listPathnames } from "../storage/blob";
import {
  findPublishedComponent,
  listFeaturedComponents,
  listPublicComponents,
} from "./component-store";

/** A public content component as anyone may see it. */
export interface PublicComponent {
  description: string;
  featured: boolean;
  handle: string;
  name: string;
  path: string;
  slug: string;
  tags: string[];
  updatedAt: Date;
}

/** Featured components for the gallery, newest feature first. `cover` is an assets-store key. */
export const featuredComponents = async () => {
  const rows = await listFeaturedComponents();

  return rows.flatMap(({ component, handle, submission }) =>
    handle === null
      ? []
      : [
          {
            cover: submission.cover,
            description: component.description,
            handle,
            name: component.name,
            path: componentPath(handle, component.slug),
            reviewedAt: submission.reviewedAt,
            slug: component.slug,
            tags: component.tags,
          },
        ],
  );
};

/** Every public component under `/u/<handle>`, newest first. */
export const publicComponents = async (handle: string) => {
  const rows = await listPublicComponents(handle);

  return rows.map(
    ({ component, submission }) =>
      ({
        description: component.description,
        featured: submission?.status === "featured",
        handle,
        name: component.name,
        path: componentPath(handle, component.slug),
        slug: component.slug,
        tags: component.tags,
        updatedAt: component.updatedAt,
      }) satisfies PublicComponent,
  );
};

/**
 * One public component and its source files' Blob keys, or null when there is none or it is
 * private. A private component is only ever shown through its owner's preview link.
 */
export const publicComponent = async (handle: string, slug: string) => {
  const found = await findPublishedComponent(handle, slug);

  if (found?.visibility !== "public") {
    return null;
  }

  const sourceKey = `${componentBuildKey(found.userId, slug, found.build)}/${COMPONENT_SOURCE_DIR}`;
  const source = await listPathnames(sourceKey).catch(() => []);

  return {
    description: found.description,
    handle,
    name: found.name,
    path: componentPath(handle, slug),
    slug,
    source: source.map((key) => ({ key, path: key.slice(sourceKey.length + 1) })),
    tags: found.tags,
    updatedAt: found.updatedAt,
  };
};
