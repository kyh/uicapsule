import { fileURLToPath } from "node:url";
import { check, generate } from "drizzle-kit/cli";

const config = fileURLToPath(new URL("../drizzle.config.ts", import.meta.url));

const checked = await check({ config });
const planned = await generate({ config, explain: true });

const ok = checked.status === "ok" && planned.status === "no_changes";

if (ok) {
  console.log("The migrations folder is sound and matches the schema.");
} else {
  console.error(
    [
      "The migrations folder is broken or behind the schema: run pnpm db:generate.",
      JSON.stringify({ check: checked, generate: planned }, null, 2),
    ].join("\n"),
  );
}

// WARNING: drizzle-kit keeps its connection open, so only an exit ends the script.
process.exit(ok ? 0 : 1);
