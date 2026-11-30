import { type } from "@orpc/contract";

import { protectedBase } from "../base";
import { bookmarkRefSchema, createBookmarkSchema, prepareBookmarkSchema } from "./bookmark-schema";

/** A saved capture as its owner and their agent read it. File URLs are public but unguessable. */
interface Bookmark {
  createdAt: Date;
  description: string;
  files: { contentType: string; name: string; url: string }[];
  html: string | null;
  id: string;
  name: string;
  pageUrl: string;
  references: string[];
  selector: string | null;
}

export const bookmarkContract = {
  /** Saves a capture whose files are uploaded under the id `prepare` returned. */
  create: protectedBase.input(createBookmarkSchema).output(type<Bookmark>()),
  /** One of the signed-in user's bookmarks. */
  get: protectedBase.input(bookmarkRefSchema).output(type<Bookmark>()),
  /** The signed-in user's bookmarks, newest first. */
  list: protectedBase.output(type<Bookmark[]>()),
  /** Starts a save: a new bookmark id and one signed upload URL per file. */
  prepare: protectedBase
    .input(prepareBookmarkSchema)
    .output(type<{ id: string; uploads: { contentType: string; name: string; url: string }[] }>()),
  /** Deletes a bookmark and its files. */
  remove: protectedBase.input(bookmarkRefSchema).output(type<{ id: string }>()),
};
