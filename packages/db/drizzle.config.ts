import type { Config } from "drizzle-kit";

import { tursoAuthToken, tursoUrl } from "./src/env.ts";

const url = tursoUrl();

if (url === undefined) {
  throw new Error("Missing TURSO_DATABASE_URL");
}

export default {
  dbCredentials: {
    authToken: tursoAuthToken(),
    url,
  },
  dialect: "turso",
  out: "./drizzle",
  schema: [
    "./src/drizzle-schema-auth.ts",
    "./src/drizzle-schema-reference.ts",
    "./src/drizzle-schema-component.ts",
    "./src/drizzle-schema-search.ts",
  ],
} satisfies Config;
