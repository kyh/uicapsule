import "server-only";
import type { BuildStatus } from "@repo/contract/reference/build-status";
import { getDb } from "@repo/db/drizzle-client";
import { ORPCError } from "@orpc/server";

import type { DbExecutor } from "../db-executor.ts";
import { findRun, moveRun } from "./run-store.ts";

/**
 * Moves an agent run to `status` and returns what was stored. A run that another call moved first (the
 * agent reporting a failure while a pull request is recorded, say) is not moved: this throws a
 * conflict naming the status it ended in, so no caller reports an outcome that was never saved.
 * Inside a transaction (`db`), that conflict rolls back whatever the transaction wrote first.
 */
export const settleRun = async (
  id: string,
  status: BuildStatus,
  values: Parameters<typeof moveRun>[2] = {},
  db: DbExecutor = getDb(),
) => {
  const moved = await moveRun(id, status, values, db);

  if (moved) {
    return moved;
  }

  const current = await findRun(id, db);

  throw new ORPCError("CONFLICT", {
    message:
      current === undefined
        ? `Build ${id} no longer exists, so it can't become ${status}.`
        : `Build ${id} is already ${current.status}, so it can't become ${status}. Nothing was recorded on it.`,
  });
};
