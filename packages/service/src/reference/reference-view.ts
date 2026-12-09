import "server-only";
import type {
  Reference,
  ReferenceBuild,
  ReferenceSummary,
} from "@repo/contract/reference/reference-contract";
import { elementSpecSchema } from "@repo/contract/reference/element-spec";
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

  const sessionId = builder === "agent" ? build.sessionId : null;

  if (status === "building") {
    view = { builder, sessionId, status, target };
  } else if (status === "failed") {
    view = { builder, error: build.error ?? "The build failed", sessionId, status, target };
  }

  return view;
};

/** A reference as its owner and their agent read it. */
export const referenceView = (record: ReferenceRecord) => {
  const { reference } = record;
  const base = assetsUrl();

  const spec = elementSpecSchema.safeParse(reference.spec);

  return {
    author: reference.author ?? null,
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
        : {
            html: reference.html,
            selector: reference.selector,
            spec: spec.success ? spec.data : null,
            url: reference.pageUrl,
          },
    tags: reference.tags,
  } satisfies Reference;
};

export const referenceSummary = ({ source, ...reference }: Reference) => {
  const picked = source?.spec?.nodes[0]?.box;

  return {
    ...reference,
    ratio: picked && picked.width > 0 && picked.height > 0 ? picked.width / picked.height : null,
    source: source === null ? null : { url: source.url },
  } satisfies ReferenceSummary;
};
