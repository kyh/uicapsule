import type { CapturedPost } from "@repo/contract/reference/captured-post";
import { reference } from "@repo/db/drizzle-schema-reference";
import { sql } from "drizzle-orm";
import type { SQL } from "drizzle-orm";
import type { AnySQLiteColumn } from "drizzle-orm/sqlite-core";

type Author = { name: string; url: string } | null;

/** The fields of a reference its workflow run may fill, as its save inserted them. */
export interface FillableRow {
  author: Author;
  description: string;
  name: string;
  post: object | null;
  tags: string[];
}

/** What a workflow run found for a reference: its files' names and its fields. */
export interface Found {
  author: Author;
  description: string;
  files: string[];
  name: string;
  post: CapturedPost | null;
  tags: string[];
  /** What the model saw, or null when it didn't look: kept beside the owner's note, never over it. */
  visualDescription: string | null;
  /** The shared tags the model picked for what it saw. */
  visualTags: string[];
}

interface FillSet {
  author?: SQL;
  description?: SQL;
  files?: string[];
  name?: SQL;
  post?: SQL;
  tags?: SQL;
  visualDescription?: string;
  visualTags?: string[];
}

const untouched = (field: string) =>
  sql`${field} NOT IN (SELECT value FROM json_each(${reference.edited}))`;

const unlessEdited = (column: AnySQLiteColumn, field: string, saved: string, found: string) =>
  sql`CASE WHEN ${column} = ${saved} AND ${untouched(field)} THEN ${found} ELSE ${column} END`;

const whenEmpty = (column: AnySQLiteColumn, field: string, empty: SQL, found: string) =>
  sql`CASE WHEN ${empty} AND ${untouched(field)} THEN ${found} ELSE ${column} END`;

/**
 * What a save's workflow run writes back, as one update: each field it found, written only where
 * the owner hasn't edited it (`edited`) and the row, at the moment of the write, still holds what the
 * save put there (a name or note), or nothing at all (tags, author, the post). The check runs inside
 * the update itself, so an edit the owner makes at any point while it runs is kept, a field
 * they cleared included. `saved` is the row as the save inserted it.
 */
export const fillSet = (saved: FillableRow, found: Found) => {
  const set: FillSet = {};

  if (found.name !== "" && found.name !== saved.name) {
    set.name = unlessEdited(reference.name, "name", saved.name, found.name);
  }

  if (found.description !== "" && found.description !== saved.description) {
    set.description = unlessEdited(
      reference.description,
      "description",
      saved.description,
      found.description,
    );
  }

  if (found.tags.length > 0) {
    set.tags = whenEmpty(
      reference.tags,
      "tags",
      sql`json_array_length(${reference.tags}) = 0`,
      JSON.stringify(found.tags),
    );
  }

  if (found.author !== null) {
    set.author = whenEmpty(
      reference.author,
      "author",
      sql`${reference.author} IS NULL`,
      JSON.stringify(found.author),
    );
  }

  if (found.post !== null) {
    set.post = whenEmpty(
      reference.post,
      "post",
      sql`${reference.post} IS NULL`,
      JSON.stringify(found.post),
    );
  }

  if (found.files.length > 0) {
    set.files = found.files;
  }

  if (found.visualDescription !== null) {
    set.visualDescription = found.visualDescription;
    set.visualTags = found.visualTags;
  }

  return set;
};
