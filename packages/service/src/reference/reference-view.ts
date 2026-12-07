import "server-only";
import type { Reference, ReferenceBuild } from "@repo/contract/reference/reference-contract";
import { referenceContentType, referenceFileKey } from "@repo/contract/reference/reference-schema";

import { assetsUrl } from "../storage/blob.ts";
import type { ReferenceRecord } from "./reference-store.ts";

const buildOf = ({ build, component }: ReferenceRecord) => {
  if (!build) {
    return null;
  }

  const { builder, status, target } = build;

  let view: ReferenceBuild = {
    builder,
    component: component?.slug === undefined ? null : component,
    pullRequestUrl: build.pullRequestUrl,
    status: "built",
    target,
  };

  if (status === "building") {
    view = { builder, status, target };
  } else if (status === "failed") {
    view = { builder, error: build.error ?? "The build failed", status, target };
  }

  return view;
};

/** A reference as its owner and their agent read it. */
export const referenceView = (record: ReferenceRecord) => {
  const { reference } = record;
  const base = assetsUrl();

  return {
    build: buildOf(record),
    createdAt: reference.createdAt,
    description: reference.description,
    files: reference.files.map((name) => ({
      contentType: referenceContentType(name) ?? "application/octet-stream",
      name,
      url: `${base}/${referenceFileKey(reference.userId, reference.id, name)}`,
    })),
    id: reference.id,
    name: reference.name,
    links: reference.links,
    source:
      reference.pageUrl === null
        ? null
        : { html: reference.html, selector: reference.selector, url: reference.pageUrl },
  } satisfies Reference;
};
