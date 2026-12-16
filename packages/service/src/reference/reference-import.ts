import "server-only";
import { referenceFileKey } from "@repo/contract/reference/reference-schema";
import type { CreateReferenceInput } from "@repo/contract/reference/reference-schema";
import type { CapturedPost } from "@repo/contract/reference/captured-post";
import { linkFallbackName } from "@repo/contract/reference/link-key";

import { fromCaptured, toCaptured } from "./sources/captured.ts";
import { pageSource } from "./sources/page-source.ts";
import { readLink, sourceFor } from "./sources/read-link.ts";
import { mediaFiles } from "./sources/source.ts";
import type { SourceFile, SourcePost } from "./sources/source.ts";
import { storeFiles } from "./store-files.ts";

/** What a save learned from its link or captured post: who made it, its text and title, and the media it stored. */
export interface Imported {
  author: { name: string; url: string } | null;
  files: SourceFile[];
  post: CapturedPost | null;
  text: string;
  title: string;
}

/** The first value that is filled in, or "". */
export const firstFilled = (...values: (string | null | undefined)[]) =>
  values.find((value) => value !== undefined && value !== null && value !== "") ?? "";

/** Runs a step that may fail without failing the save: its error is logged and it gives null. */
export const orNull = async <T>(what: string, work: () => Promise<T>) => {
  try {
    return await work();
  } catch (error) {
    console.error(`[reference] ${what} failed`, error instanceof Error ? error.message : error);

    return null;
  }
};

/** What the extension read off the page, if it read anything. */
export const capturedOf = (input: CreateReferenceInput) => input.source?.post ?? null;

const importedFrom = (post: SourcePost, files: SourceFile[], captured: CapturedPost | null) =>
  ({
    author: captured?.author ?? post.author,
    files,
    post: captured ?? toCaptured(post),
    text: firstFilled(captured?.text, post.text).slice(0, 2000),
    title: firstFilled(captured?.title, post.title),
  }) satisfies Imported;

const pageMedia = async (post: SourcePost, link: string, maxBytes: number | null) => {
  if (post.source === "page") {
    return [];
  }

  const page = await orNull("page read", async () => await pageSource.read(new URL(link)));

  return page === null ? [] : await mediaFiles(page, maxBytes);
};

/**
 * Who imports a link's media and how much: an account's import, which streams its videos
 * (`mediaFiles`) and falls back to the page's own media, or a visitor's, read whole under
 * `maxBytes` for its issue.
 */
export type Importer = { maxBytes: null; userId: string } | { maxBytes: number; userId: null };

/**
 * Reads a save's first link through its site's source and stores its media under the save's id:
 * the site's own, else what the extension captured, else (for an account) the page's. Null when
 * there is no link or it can't be read.
 */
export const importLink = async ({ maxBytes, userId }: Importer, input: CreateReferenceInput) => {
  const [link] = input.links;
  const captured = capturedOf(input);

  if (link === undefined) {
    return null;
  }

  return await orNull("link import", async () => {
    const post = await readLink(link);
    let files = await mediaFiles(post, maxBytes);

    if (files.length === 0 && captured !== null) {
      files = await mediaFiles(fromCaptured(captured), maxBytes);
    }

    if (files.length === 0 && userId !== null) {
      files = await pageMedia(post, link, maxBytes);
    }

    const stored = await storeFiles(files, (name) => referenceFileKey(userId, input.id, name));

    return importedFrom(post, stored, captured);
  });
};

/**
 * What a save that uploaded its own files says about itself, for its blank fields: the captured
 * post when it has text or an author, else its link's site source (never a plain page). No media.
 */
export const readAbout = async (input: CreateReferenceInput) => {
  const captured = capturedOf(input);

  if (captured !== null && (captured.text !== "" || captured.author !== null)) {
    return importedFrom(fromCaptured(captured), [], captured);
  }

  const link = input.links[0] ?? input.source?.url;
  const source = link === undefined ? null : sourceFor(link);

  if (link === undefined || source === null || source.name === "page") {
    return null;
  }

  const post = await orNull("link read", async () => await readLink(link));

  return post === null ? null : importedFrom(post, [], captured);
};

/** A name for a save with none: its source's title, else one made from its page or link. */
export const fallbackName = (input: CreateReferenceInput, imported: Imported | null) => {
  const title = firstFilled(imported?.title, capturedOf(input)?.title);

  if (title !== "") {
    return title.slice(0, 80);
  }

  const page = input.source?.url ?? input.links[0];

  return page === undefined ? "Untitled reference" : linkFallbackName(page);
};
