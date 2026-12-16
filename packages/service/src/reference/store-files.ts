import "server-only";

import { putFile } from "../storage/blob.ts";
import type { SourceFile } from "./sources/source.ts";

/**
 * Writes the files an import brought in, all at once, and returns the ones that were written. A
 * file that fails to write is logged and left out rather than failing the rest, so the reference
 * lists exactly what is in storage and nothing written is orphaned.
 */
export const storeFiles = async (
  files: SourceFile[],
  keyOf: (name: string) => string,
  put = putFile,
) => {
  const results = await Promise.allSettled(
    files.map(async (file) => {
      await put(keyOf(file.name), file.body, file.contentType);

      return file;
    }),
  );

  return results.flatMap((result, index) => {
    if (result.status === "fulfilled") {
      return [result.value];
    }

    console.error(
      `[reference] storing ${files[index]?.name ?? "a file"} failed`,
      result.reason instanceof Error ? result.reason.message : result.reason,
    );

    return [];
  });
};
