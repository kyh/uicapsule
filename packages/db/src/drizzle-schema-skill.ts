import { integer, primaryKey, sqliteTable, text } from "drizzle-orm/sqlite-core";

import { user } from "./drizzle-schema-auth.ts";
import { nowMs } from "./now-ms.ts";

/**
 * A token an account holds from a maker of members' skills (`source`, an id in
 * `@repo/contract/user/skill-source-schema`), so `/mcp` can fetch that maker's skills for that account
 * alone. `sealedToken` is encrypted (`sealed-token.ts` in `@repo/service`), and the skills themselves
 * are never stored.
 */
export const skillToken = sqliteTable(
  "skill_token",
  {
    connectedAt: integer("connected_at", { mode: "timestamp_ms" }).default(nowMs()).notNull(),
    sealedToken: text("sealed_token").notNull(),
    source: text("source").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (table) => [primaryKey({ columns: [table.userId, table.source] })],
);
