import "server-only";
import type {
  Reference,
  ReferenceBuild,
  ReferenceSummary,
} from "@repo/contract/reference/reference-contract";
import { capturedPostSchema } from "@repo/contract/reference/captured-post";
import { elementSpecSchema } from "@repo/contract/reference/element-spec";
import {
  isSettling,
  referenceContentType,
  referenceFileKey,
} from "@repo/contract/reference/reference-schema";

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

const SETTLING_STALE_MS = 10 * 60 * 1000;

const statusOf = ({ createdAt, status }: ReferenceRecord["reference"], now: number) =>
  isSettling(status) && now - createdAt.getTime() > SETTLING_STALE_MS ? "failed" : status;

/**
 * A reference as its owner and their agent read it, with every build it has had, newest first. One
 * still settling after ten minutes has failed, and a build still queued five minutes on never
 * started, and reads as failed.
 */
export const referenceView = (record: ReferenceRecord) => {
  const { reference } = record;
  const base = assetsUrl();
  const now = Date.now();

  const spec = elementSpecSchema.safeParse(reference.spec);
  const post = capturedPostSchema.safeParse(reference.post);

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
    status: statusOf(reference, now),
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
