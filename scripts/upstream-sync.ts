import { existsSync } from "node:fs";
import { consola } from "consola";

import { assetsUrl } from "./blob-env.ts";
import { blobEnv } from "./env.ts";
import { inOrder } from "./in-order.ts";
import {
  SOURCE_FILE,
  readBuiltOn,
  upstreamFolder,
  upstreamSourceSchema,
  writeUpstreamSource,
} from "./upstream-source.ts";

const assets = await assetsUrl(blobEnv());

const readBackup = async (repository: string) => {
  const response = await fetch(`${assets}/upstream/${repository}/${SOURCE_FILE}?at=${Date.now()}`);

  if (!response.ok) {
    throw new Error(`${response.status} for our backup of ${repository}`);
  }

  return upstreamSourceSchema.parse(await response.json());
};

await inOrder(readBuiltOn(), async ({ builtOn, slug }) => {
  const [download] = await Promise.allSettled([readBackup(builtOn.repository)]);

  if (download.status === "rejected") {
    const outcome = existsSync(upstreamFolder(slug, builtOn))
      ? "so its files stay as they are"
      : "so it won't build until `pnpm upstream:sync` works";

    consola.warn(
      `references/${slug}: couldn't read our backup of ${builtOn.repository}, ${outcome}.`,
      download.reason,
    );

    return;
  }

  const count = writeUpstreamSource(slug, builtOn, download.value);

  consola.success(
    `references/${slug}: ${count} files of ${builtOn.repository}@${download.value.commit.slice(0, 7)}`,
  );
});
