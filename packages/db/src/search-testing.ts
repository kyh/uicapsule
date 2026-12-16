import { execFileSync } from "node:child_process";
import path from "node:path";
import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import { relations } from "./drizzle-relations.ts";

const root = path.resolve(import.meta.dirname, "..");

const ddl = execFileSync(
  process.execPath,
  [
    path.join(root, "node_modules/drizzle-kit/bin.js"),
    "export",
    "--dialect",
    "sqlite",
    "--schema",
    "./src/drizzle-schema-search.ts",
  ],
  { cwd: root, encoding: "utf-8" },
);

export const testSearchDatabase = async () => {
  const client = createClient({ url: ":memory:" });
  await client.executeMultiple(ddl);

  return drizzle({ client, relations });
};
