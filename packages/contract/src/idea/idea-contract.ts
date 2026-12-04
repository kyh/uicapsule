import { type } from "@orpc/contract";

import { protectedBase, publicBase } from "../base.ts";
import { ideaRefSchema, createIdeaSchema, prepareIdeaSchema } from "./idea-schema.ts";

export interface IdeaFile {
  contentType: string;
  name: string;
  url: string;
}

/**
 * Where an idea is in its build, by the UICapsule agent (`agent`) or the owner's own agent
 * (`owner`), and where it goes: into the owner's account, or, for an admin's idea the agent
 * builds, into a pull request on the repository (`pullRequestUrl` once it is open).
 */
export type IdeaBuild = { builder: "agent" | "owner"; target: BuildTarget } & (
  | { status: "building" }
  | {
      component: { name: string; slug: string } | null;
      pullRequestUrl: string | null;
      status: "built";
    }
  | { error: string; status: "failed" }
);

/** Where a build goes: the owner's account (every build but one), or a pull request on the repo. */
export type BuildTarget = "account" | "repository";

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

/** An open `request` issue on the repo, read back as an idea: how far the UICapsule agent has taken it. */
export interface RequestIssue {
  createdAt: Date;
  description: string;
  issueUrl: string;
  name: string;
  number: number;
  pageUrl: string | null;
  preview: string | null;
  status: "building" | "ready" | "requested";
}

/**
 * Where a saved idea went: a signed-in account's (the admin's too) into the account; a visitor's
 * into a GitHub issue, which the UICapsule agent builds into the repo once it is labelled `ready`.
 */
export type SavedIdea =
  | { idea: Idea; savedTo: "account" }
  | { issueUrl: string; savedTo: "github" };

export const ideaContract = {
  /** Builds one of the account's ideas with the UICapsule agent: into the account, or, for an admin, into a pull request. */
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
