import "server-only";
import { componentPath } from "@repo/contract/reference/component-schema";
import type {
  PublicReference,
  Reference,
  ReferenceBuild,
  ReferenceSummary,
} from "@repo/contract/reference/reference-contract";
import { capturedPostSchema } from "@repo/contract/reference/captured-post";
import { elementSpecSchema } from "@repo/contract/reference/element-spec";
import { referenceContentType, referenceFileKey } from "@repo/contract/reference/reference-schema";

import { assetsUrl } from "../storage/blob.ts";
import type { RunRow } from "../agent-build/run-store.ts";
import type { PublicReferenceRecord, ReferenceRecord } from "./reference-store.ts";

type Component = ReferenceRecord["components"][number];

const publishedAt = ({ name, slug }: Component) => (slug === null ? null : { name, slug });

const componentView = (component: Component) =>
  ({
    builder: "owner",
    createdAt: component.createdAt,
    id: component.id,
    published: publishedAt(component),
    pullRequestUrl: null,
    status: "ready",
    target: "account",
  }) satisfies ReferenceBuild;

const runView = (run: RunRow, components: Component[]) => {
  const { createdAt, id, sessionId, target } = run;
  const base = { builder: "agent" as const, createdAt, id, target };

  if (run.status === "ready") {
    const made = components.find((component) => component.id === run.componentId);

    return {
      ...base,
      published: made ? publishedAt(made) : null,
      pullRequestUrl: run.pullRequestUrl,
      status: "ready",
    } satisfies ReferenceBuild;
  }

  if (run.status === "failed") {
    return {
      ...base,
      error: run.error ?? "The build failed",
      sessionId,
      status: "failed",
    } satisfies ReferenceBuild;
  }

  if (run.status === "building" && sessionId !== null) {
    return { ...base, sessionId, status: "building" } satisfies ReferenceBuild;
  }

  return { ...base, status: "queued" } satisfies ReferenceBuild;
};

const buildsOf = ({ components, runs }: ReferenceRecord) => {
  const byAgent = new Set(runs.map((run) => run.componentId));

  return [
    ...runs.map((run) => runView(run, components)),
    ...components.filter((component) => !byAgent.has(component.id)).map(componentView),
  ].toSorted((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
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
    builds: buildsOf(record),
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
    visibility: reference.visibility,
    visualDescription: reference.visualDescription,
    visualTags: reference.visualTags,
  } satisfies Reference;
};

const ratioOf = ({ source }: Reference) => {
  const picked = source?.spec?.nodes[0]?.box;

  return picked && picked.width > 0 && picked.height > 0 ? picked.width / picked.height : null;
};

/**
 * A public reference as anyone reads it. Only what is named here leaves the account: the captured
 * markup, selector, styles and page text never do, nor do builds that are private or under way.
 */
export const publicReferenceView = (record: PublicReferenceRecord) => {
  const { handle } = record;
  const view = referenceView(record);

  return {
    author: view.author,
    builds: record.components.flatMap(({ name, slug, visibility }) =>
      slug !== null && visibility === "public" ? [{ name, path: componentPath(handle, slug) }] : [],
    ),
    createdAt: view.createdAt,
    description: view.description,
    files: view.files,
    handle,
    id: view.id,
    links: view.links,
    name: view.name,
    ratio: ratioOf(view),
    source: view.source === null ? null : { url: view.source.url },
    tags: view.tags,
    visualDescription: view.visualDescription,
    visualTags: view.visualTags,
  } satisfies PublicReference;
};

export const referenceSummary = (full: Reference) => {
  const { post: _post, source, ...reference } = full;

  return {
    ...reference,
    ratio: ratioOf(full),
    source: source === null ? null : { url: source.url },
  } satisfies ReferenceSummary;
};
