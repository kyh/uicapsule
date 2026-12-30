import type { AccountHolder } from "@repo/service/account/account-holder";
import { visibleComponents } from "@repo/service/reference/component-showcase";
import { visibleReferences } from "@repo/service/reference/reference-showcase";

import type { SearchResult } from "./service.ts";

type Viewer = Pick<AccountHolder, "id"> | null;

const idsOf = (results: SearchResult[], kind: "capture" | "component") =>
  results.flatMap((result) => (result.kind === kind ? [result.id] : []));

const load = async (results: SearchResult[], viewer: Viewer) => {
  const viewerId = viewer?.id ?? null;
  const componentIds = idsOf(results, "component");

  const [components, captures] = await Promise.all([
    componentIds.length === 0 ? [] : visibleComponents(viewerId, componentIds),
    visibleReferences(viewerId, idsOf(results, "capture")),
  ]);

  const entries = [
    ...components.map((component) => ({ component, id: component.id, kind: "component" as const })),
    ...captures.own.map((reference) => ({
      id: reference.id,
      kind: "own-capture" as const,
      reference,
    })),
    ...captures.others.map((reference) => ({
      id: reference.id,
      kind: "public-capture" as const,
      reference,
    })),
  ];

  return new Map(entries.map((entry) => [entry.id, entry]));
};

/**
 * Ranked results with what each one is, read from its own row for this viewer, in rank order. The
 * index only names an account's entry: one the viewer may no longer see, or that is gone, is dropped.
 */
export const resolveResults = async (results: SearchResult[], viewer: Viewer) => {
  const found = await load(results, viewer);

  const resolved = results.map((result) =>
    result.kind === "featured" ? { kind: result.kind, result } : found.get(result.id),
  );

  return resolved.filter((entry) => entry !== undefined);
};

export type ResolvedResult = Awaited<ReturnType<typeof resolveResults>>[number];
