import type { CapturedPost } from "@repo/contract/reference/captured-post";

type Author = { name: string; url: string } | null;

/** The fields of a saved row the background step may fill, as the row holds them now. */
export interface FillableRow {
  author: Author;
  description: string;
  name: string;
  post: object | null;
  tags: string[];
}

/** What the background step found for a reference: its media's file names (null when it kept the uploads) and its fields. */
export interface Found {
  author: Author;
  description: string;
  files: string[] | null;
  name: string;
  post: CapturedPost | null;
  tags: string[];
}

interface FilledValues {
  author?: { name: string; url: string };
  description?: string;
  files?: string[];
  name?: string;
  post?: CapturedPost;
  tags?: string[];
}

/**
 * What a save's background step writes back: each field it found, only where the row still holds what
 * the save itself put there, so an edit the owner made while it ran is kept. `saved` is the row as
 * the save inserted it.
 */
export const filledValues = (current: FillableRow, saved: FillableRow, found: Found) => {
  const values: FilledValues = {};

  if (current.name === saved.name && found.name !== "" && found.name !== current.name) {
    values.name = found.name;
  }

  if (
    current.description === saved.description &&
    found.description !== "" &&
    found.description !== current.description
  ) {
    values.description = found.description;
  }

  if (current.tags.length === 0 && found.tags.length > 0) {
    values.tags = found.tags;
  }

  if (current.author === null && found.author !== null) {
    values.author = found.author;
  }

  if (current.post === null && found.post !== null) {
    values.post = found.post;
  }

  if (found.files !== null && found.files.length > 0) {
    values.files = found.files;
  }

  return values;
};
