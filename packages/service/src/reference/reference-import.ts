import "server-only";
import { referenceFileKey } from "@repo/contract/reference/reference-schema";
import type { CreateReferenceInput } from "@repo/contract/reference/reference-schema";
import type { CapturedPost } from "@repo/contract/reference/captured-post";
import { linkFallbackName } from "@repo/contract/reference/link-key";

import { fromCaptured, toCaptured } from "./sources/captured.ts";
import { pageSource } from "./sources/page-source.ts";
import { readLink, sourceFor } from "./sources/read-link.ts";
import { mediaFiles } from "./sources/source.ts";
import type { SourcePost } from "./sources/source.ts";
import { storeFiles } from "./store-files.ts";

/** What a save's link or captured post says: who made it, its text and title, and the post as kept. */
export interface Learned {
  author: { name: string; url: string } | null;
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

/** What a save says about itself: what the extension captured, then what its source read. */
export const learnedFrom = (input: CreateReferenceInput, post: SourcePost | null) => {
  const captured = capturedOf(input);

  return {
    author: captured?.author ?? post?.author ?? null,
    post: captured ?? (post === null ? null : toCaptured(post)),
    text: firstFilled(captured?.text, post?.text).slice(0, 2000),
    title: firstFilled(captured?.title, post?.title),
  } satisfies Learned;
};

const pageMedia = async (post: SourcePost | null, link: string, maxBytes: number | null) => {
  if (post?.source === "page") {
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
 * Reads what a save points at, downloading no media: its first link through its site's source, or,
 * for a save that uploaded its own files, the captured post when it has text or an author, else its
 * link's site source (never a plain page). Null when there is nothing to read; throws when the link
 * can't be read.
 */
export const readSource = async (input: CreateReferenceInput) => {
  const [link] = input.links;

  if (input.files.length === 0) {
    return link === undefined ? null : await readLink(link);
  }

  const captured = capturedOf(input);

  if (captured !== null && (captured.text !== "" || captured.author !== null)) {
    return fromCaptured(captured);
  }

  const page = link ?? input.source?.url;
  const source = page === undefined ? null : sourceFor(page);

  return page === undefined || source === null || source.name === "page"
    ? null
    : await readLink(page);
};

/**
 * Stores a link-only save's media under its id and returns the files' names: what its source read
 * (`post`), else what the extension captured, else (for an account) the page's. A file that can't be
 * stored is left out; throws when there were some and none could be.
 */
export const importMedia = async (
  { maxBytes, userId }: Importer,
  input: CreateReferenceInput,
  post: SourcePost | null,
) => {
  const [link] = input.links;
  const captured = capturedOf(input);
  let files = post === null ? [] : await mediaFiles(post, maxBytes);

  if (files.length === 0 && captured !== null) {
    files = await mediaFiles(fromCaptured(captured), maxBytes);
  }

  if (files.length === 0 && userId !== null && link !== undefined) {
    files = await pageMedia(post, link, maxBytes);
  }

  const stored = await storeFiles(files, (name) => referenceFileKey(userId, input.id, name));

  if (files.length > 0 && stored.length === 0) {
    throw new Error(`None of ${files.length} files could be stored`);
  }

  return stored.map((file) => file.name);
};

/** A name for a save with none: its source's title, else one made from its page or link. */
export const fallbackName = (input: CreateReferenceInput, learned: Learned | null) => {
  const title = firstFilled(learned?.title, capturedOf(input)?.title);

  if (title !== "") {
    return title.slice(0, 80);
  }

  const page = input.source?.url ?? input.links[0];

  return page === undefined ? "Untitled reference" : linkFallbackName(page);
};
