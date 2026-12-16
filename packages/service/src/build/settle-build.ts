import "server-only";
import type { BuildStatus } from "@repo/contract/reference/build-status";
import { getDb } from "@repo/db/drizzle-client";
import { ORPCError } from "@orpc/server";

import type { DbExecutor } from "../db-executor.ts";

import { findBuild, moveBuild } from "../reference/reference-store.ts";

/**
 * Moves a build to `status` and returns what was stored. A build that another call moved first (the
 * agent reporting a failure while a pull request is recorded, say) is not moved: this throws a
 * conflict naming the status it ended in, so no caller reports an outcome that was never saved.
 * Inside a transaction (`db`), that conflict rolls back whatever the transaction wrote first.
 */
export const settleBuild = async (
  id: string,
  status: BuildStatus,
  values: Parameters<typeof moveBuild>[2] = {},
  db: DbExecutor = getDb(),
) => {
  const moved = await moveBuild(id, status, values, db);

  if (moved) {
    return moved;
  }

  const current = await findBuild(id, db);

  throw new ORPCError("CONFLICT", {
    message:
      current === undefined
        ? `Build ${id} no longer exists, so it can't become ${status}.`
        : `Build ${id} is already ${current.status}, so it can't become ${status}. Nothing was recorded on the build.`,
  });
};
