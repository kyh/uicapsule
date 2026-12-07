import { referenceContentType } from "@repo/contract/reference/reference-schema";

const LEGACY_PREFIX = "ideas";

const currentPathname = (legacy: string) => `references/${legacy.slice(LEGACY_PREFIX.length + 1)}`;

/** The Blob calls a move needs, so a test can stand in for the store. */
export interface LegacyStore {
  copy: (from: string, to: string, contentType: string | undefined) => Promise<void>;
  del: (pathnames: string[]) => Promise<void>;
  list: (prefix: string) => Promise<string[]>;
}

/** `dryRun` lists the moves without making them; `keep` copies without deleting the originals. */
export interface MoveOptions {
  dryRun: boolean;
  keep: boolean;
}

/**
 * Moves every file under `ideas/` to the same place under `references/`. Rows hold only file
 * names and keys are derived, so no row changes. Safe to re-run: a moved file is gone from
 * `ideas/`, and a copy over a half-finished run overwrites the same bytes.
 */
export const moveLegacyFiles = async (store: LegacyStore, { dryRun, keep }: MoveOptions) => {
  const legacy = await store.list(LEGACY_PREFIX);
  const moves = legacy.map((from) => ({ from, to: currentPathname(from) }));

  if (dryRun) {
    return moves;
  }

  await Promise.all(
    moves.map(async ({ from, to }) => {
      await store.copy(from, to, referenceContentType(from));
    }),
  );

  if (!keep && legacy.length > 0) {
    await store.del(legacy);
  }

  return moves;
};
