import "server-only";
import type {
  Reference,
  ReferenceBuild,
  ReferenceSummary,
} from "@repo/contract/reference/reference-contract";
import { capturedPostSchema } from "@repo/contract/reference/captured-post";
import { elementSpecSchema } from "@repo/contract/reference/element-spec";
import { referenceContentType, referenceFileKey } from "@repo/contract/reference/reference-schema";

import { assetsUrl } from "../storage/blob.ts";
import type { BuildRecord, ReferenceRecord } from "./reference-store.ts";

const buildView = ({ build, component }: BuildRecord) => {
  const { builder, createdAt, id, target } = build;
  const base = { builder, createdAt, id, target };

  if (build.status === "ready") {
    return {
      ...base,
      component: component?.slug === undefined ? null : component,
      pullRequestUrl: build.pullRequestUrl,
      status: "ready",
    } satisfies ReferenceBuild;
  }

  if (build.status === "failed") {
    return {
      ...base,
      error: build.error ?? "The build failed",
      sessionId: builder === "agent" ? build.sessionId : null,
      status: "failed",
    } satisfies ReferenceBuild;
  }

  if (build.status === "building" && build.sessionId !== null) {
    return { ...base, sessionId: build.sessionId, status: "building" } satisfies ReferenceBuild;
  }

  return { ...base, status: "queued" } satisfies ReferenceBuild;
};

/**
 * A reference as its owner and their agent read it, with every build it has had, newest first, as
 * the database holds them: stranded rows are failed there (`failStranded`), not here.
 */
export const referenceView = (record: ReferenceRecord) => {
  const { reference } = record;
  const base = assetsUrl();

  const spec = elementSpecSchema.safeParse(reference.spec);
  const post = capturedPostSchema.safeParse(reference.post);

  return {
    author: reference.author ?? null,
    builds: record.builds.map(buildView),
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
    post: post.success ? post.data : null,
    source:
      reference.pageUrl === null
        ? null
        : {
            html: reference.html,
            selector: reference.selector,
            spec: spec.success ? spec.data : null,
            url: reference.pageUrl,
          },
    status: reference.status,
    tags: reference.tags,
  } satisfies Reference;
};

export const referenceSummary = ({ post: _post, source, ...reference }: Reference) => {
  const picked = source?.spec?.nodes[0]?.box;

  return {
    ...reference,
    ratio: picked && picked.width > 0 && picked.height > 0 ? picked.width / picked.height : null,
    source: source === null ? null : { url: source.url },
  } satisfies ReferenceSummary;
};
