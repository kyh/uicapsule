import "server-only";
import type { Idea, IdeaBuild } from "@repo/contract/idea/idea-contract";
import { ideaContentType, ideaFileKey } from "@repo/contract/idea/idea-schema";

import { assetsUrl } from "../storage/blob.ts";
import type { IdeaRecord } from "./idea-store.ts";

const buildOf = ({ build, component }: IdeaRecord) => {
  if (!build) {
    return null;
  }

  const { builder, status, target } = build;

  let view: IdeaBuild = {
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

/** An idea as its owner and their agent read it. */
export const ideaView = (record: IdeaRecord) => {
  const { idea } = record;
  const base = assetsUrl();

  return {
    build: buildOf(record),
    createdAt: idea.createdAt,
    description: idea.description,
    files: idea.files.map((name) => ({
      contentType: ideaContentType(name) ?? "application/octet-stream",
      name,
      url: `${base}/${ideaFileKey(idea.userId, idea.id, name)}`,
    })),
    id: idea.id,
    name: idea.name,
    references: idea.references,
    source:
      idea.pageUrl === null
        ? null
        : { html: idea.html, selector: idea.selector, url: idea.pageUrl },
  } satisfies Idea;
};
