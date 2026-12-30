import "server-only";
import { listReferenceRows } from "../reference/reference-store.ts";
import { currentDigest, defaultIndexing } from "./entry-document.ts";
import type { Indexing } from "./entry-document.ts";
import { referenceDraft, writeReference } from "./index-reference.ts";
import { catalogSearch } from "./search-store.ts";

const BATCH = 4;

const SETTLED = new Set(["failed", "ready"]);

interface Job {
  id: string;
  index: () => Promise<void>;
}

const attempt = async ({ id, index }: Job) => {
  try {
    await index();

    return [];
  } catch (error) {
    return [`${id}: ${error instanceof Error ? error.message : String(error)}`];
  }
};

const runAll: (jobs: Job[]) => Promise<string[]> = async (jobs) => {
  if (jobs.length === 0) {
    return [];
  }

  const failed = await Promise.all(jobs.slice(0, BATCH).map(attempt));

  return [...failed.flat(), ...(await runAll(jobs.slice(BATCH)))];
};

/**
 * Brings what accounts keep, components and captures, up to date in the search index: each
 * one missing, changed since, or written without its embedding is indexed again. Nothing is pruned,
 * since an entry goes with its row. A capture still being filled in is left to its own workflow run.
 */
export const syncEntries = async (indexing: Indexing = defaultIndexing()) => {
  const [rows, digests] = await Promise.all([
    listReferenceRows(),
    catalogSearch().digests("accounts"),
  ]);

  const jobs = rows
    .filter(
      (row) =>
        SETTLED.has(row.status) &&
        digests.get(row.id) !== currentDigest(referenceDraft(row), indexing.enabled),
    )
    .map((row) => ({
      id: row.id,
      index: async () => {
        await writeReference(row, indexing, { patient: true });
      },
    }));

  const failed = await runAll(jobs);

  return { failed, total: rows.length, updated: jobs.length - failed.length };
};
