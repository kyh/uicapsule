import { type } from "@orpc/contract";

import { protectedBase, publicBase } from "../base.ts";
import { ideaRefSchema, createIdeaSchema, prepareIdeaSchema } from "./idea-schema.ts";

export interface IdeaFile {
  contentType: string;
  name: string;
  url: string;
}

/**
 * Where an idea is in its build into its owner's account: by the UICapsule agent (`agent`) or
 * the owner's own agent (`owner`).
 */
export type IdeaBuild =
  | { builder: "agent" | "owner"; status: "building" }
  | {
      builder: "agent" | "owner";
      component: { name: string; slug: string } | null;
      status: "built";
    }
  | { builder: "agent" | "owner"; error: string; status: "failed" };

/** An idea as its owner and their agent read it. File URLs are public but unguessable. */
export interface Idea {
  build: IdeaBuild | null;
  createdAt: Date;
  description: string;
  files: IdeaFile[];
  id: string;
  name: string;
  references: string[];
  source: { html: string | null; selector: string | null; url: string } | null;
}

/** Who filed a request issue: both arrive through the same token, so the `admin` label is the only tell. */
export type IssueFiler = "admin" | "visitor";

/** An open `request` issue on the repo, read back as an idea: how far the UICapsule agent has taken it. */
export interface RequestIssue {
  createdAt: Date;
  description: string;
  filedBy: IssueFiler;
  issueUrl: string;
  name: string;
  number: number;
  pageUrl: string | null;
  preview: string | null;
  status: "building" | "ready" | "requested";
}

/**
 * Where a saved idea went: a signed-in user's into their account; a visitor's or an admin's
 * into a GitHub issue, which the UICapsule agent builds into the repo once it is labelled `ready`.
 */
export type SavedIdea =
  | { idea: Idea; savedTo: "account" }
  | { issueUrl: string; savedTo: "github" };

export const ideaContract = {
  /** Builds one of the account's ideas with the UICapsule agent, into the account. */
  build: protectedBase.input(ideaRefSchema).output(type<Idea>()),
  /** Saves an idea whose files are uploaded under the id `prepare` returned. */
  create: publicBase.input(createIdeaSchema).output(type<SavedIdea>()),
  /** One of the signed-in user's ideas. */
  get: protectedBase.input(ideaRefSchema).output(type<Idea>()),
  /** The signed-in user's ideas, newest first. */
  list: protectedBase.output(type<Idea[]>()),
  /** Starts a save: a new idea id and one signed upload URL per file. */
  prepare: publicBase.input(prepareIdeaSchema).output(type<{ id: string; uploads: IdeaFile[] }>()),
  /** Deletes one of the account's ideas and its files. */
  remove: protectedBase.input(ideaRefSchema).output(type<{ id: string }>()),
};
