import type { Config } from "drizzle-kit";

import { databaseAuthToken, databaseUrl } from "./src/env.ts";

const url = databaseUrl();

if (url === undefined) {
  throw new Error("Missing TURSO_DATABASE_URL");
}

export default {
  dbCredentials: {
    authToken: databaseAuthToken(),
    url,
  },
  dialect: "turso",
  out: "./drizzle",
  schema: [
    "./src/drizzle-schema-auth.ts",
    "./src/drizzle-schema-reference.ts",
    "./src/drizzle-schema-component.ts",
    "./src/drizzle-schema-search.ts",
    "./src/drizzle-schema-skill.ts",
  ],
} satisfies Config;
