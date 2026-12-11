import "server-only";
import type {
  Reference,
  ReferenceBuild,
  ReferenceSummary,
} from "@repo/contract/reference/reference-contract";
import { elementSpecSchema } from "@repo/contract/reference/element-spec";
import { referenceContentType, referenceFileKey } from "@repo/contract/reference/reference-schema";

import { assetsUrl } from "../storage/blob.ts";
import { QUEUED_NEVER_STARTS_AFTER_MS } from "./reference-store.ts";
import type { BuildRecord, ReferenceRecord } from "./reference-store.ts";

const buildView = ({ build, component }: BuildRecord, now: number) => {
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

  if (now - createdAt.getTime() < QUEUED_NEVER_STARTS_AFTER_MS) {
    return { ...base, status: "queued" } satisfies ReferenceBuild;
  }

  return {
    ...base,
    error: "The agent did not start. Try again.",
    sessionId: null,
    status: "failed",
  } satisfies ReferenceBuild;
};

/**
 * A reference as its owner and their agent read it, with every build it has had, newest first. A
 * build still queued five minutes on never started, and reads as failed.
 */
export const referenceView = (record: ReferenceRecord) => {
  const { reference } = record;
  const base = assetsUrl();
  const now = Date.now();

  const spec = elementSpecSchema.safeParse(reference.spec);

  return {
    author: reference.author ?? null,
    builds: record.builds.map((build) => buildView(build, now)),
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
