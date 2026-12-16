import type { PublicFetch } from "../link-preview.ts";
import { pageSource } from "./page-source.ts";
import type { LinkSource } from "./source.ts";
import { xSource } from "./x-source.ts";

const SOURCES: LinkSource[] = [xSource];

/** The source that reads a link: its own site's, or `page` for any other public page. */
export const sourceFor = (link: string) => {
  try {
    const url = new URL(link);

    return SOURCES.find((source) => source.matches(url)) ?? pageSource;
  } catch {
    return null;
  }
};

/**
 * Reads what a link holds (text, author, title and media URLs) through its site's source, and
 * through `page` when that site's own source fails. Downloads nothing; `mediaFiles` does.
 */
export const readLink = async (link: string, options?: PublicFetch) => {
  const source = sourceFor(link);

  if (source === null) {
    throw new Error("This isn't a link");
  }

  const url = new URL(link);

  if (source === pageSource) {
    return await pageSource.read(url, options);
  }

  try {
    return await source.read(url, options);
  } catch (error) {
    console.error(
      `[source] ${source.name} failed, reading the page`,
      error instanceof Error ? error.message : error,
    );

    return await pageSource.read(url, options);
  }
};
