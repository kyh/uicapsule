import { copy, del } from "@vercel/blob";

import { moveLegacyFiles } from "./reference/legacy-files.ts";
import { blobToken, listPathnames } from "./storage/blob.ts";

const args = new Set(process.argv.slice(2));
const dryRun = args.has("--dry-run");
const keep = args.has("--keep");
const unknown = [...args].filter((arg) => arg !== "--dry-run" && arg !== "--keep");

if (unknown.length > 0) {
  console.error("Usage: pnpm move-reference-files [--dry-run] [--keep]");
  process.exit(1);
}

try {
  const token = blobToken();

  const moves = await moveLegacyFiles(
    {
      copy: async (from, to, contentType) => {
        await copy(from, to, {
          access: "public",
          addRandomSuffix: false,
          allowOverwrite: true,
          cacheControlMaxAge: 31_536_000,
          contentType,
          token,
        });
      },
      del: async (pathnames) => {
        await del(pathnames, { token });
      },
      list: listPathnames,
    },
    { dryRun, keep },
  );

  for (const { from, to } of moves) {
    console.log(`${dryRun ? "would move" : "moved"} ${from} → ${to}`);
  }

  console.log(
    moves.length === 0
      ? "Nothing under ideas/: already migrated."
      : `${dryRun ? "Would move" : "Moved"} ${moves.length} file(s)${keep && !dryRun ? ", originals kept" : ""}.`,
  );
  process.exit(0);
} catch (error: unknown) {
  console.error(error);
  process.exit(1);
}
