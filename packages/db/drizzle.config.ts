import type { Config } from "drizzle-kit";

const url = process.env.TURSO_DATABASE_URL;

if (url === undefined || url === "") {
  throw new Error("Missing TURSO_DATABASE_URL");
}

const authToken = process.env.TURSO_AUTH_TOKEN;

export default {
  dbCredentials: {
    authToken: authToken === "" ? undefined : authToken,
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
