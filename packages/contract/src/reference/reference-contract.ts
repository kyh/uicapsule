import { type } from "@orpc/contract";

import { protectedBase, publicBase } from "../base.ts";
import type { ElementSpec } from "./element-spec.ts";
import {
  referenceRefSchema,
  createReferenceSchema,
  prepareReferenceSchema,
  previewLinkSchema,
  searchReferencesSchema,
  updateReferenceSchema,
} from "./reference-schema.ts";

export interface ReferenceFile {
  contentType: string;
  name: string;
  url: string;
}

/**
 * Where a reference is in its build, by the UICapsule agent (`agent`) or the owner's own agent
 * (`owner`), and where it goes: into the owner's account, or, for an admin's reference the agent
 * builds, into a pull request on the repository (`pullRequestUrl` once it is open).
 */
export type ReferenceBuild = { builder: "agent" | "owner"; target: BuildTarget } & (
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

/** A reference as its owner and their agent read it. File URLs are public but unguessable. */
export interface Reference {
  author: { name: string; url: string } | null;
  build: ReferenceBuild | null;
  createdAt: Date;
  description: string;
  files: ReferenceFile[];
  id: string;
  name: string;
  links: string[];
  source: {
    html: string | null;
    selector: string | null;
    spec: ElementSpec | null;
    url: string;
  } | null;
  tags: string[];
}

/** A search of the account's references: the best matches, how many matched, and every tag the account uses. */
export interface ReferenceSearch {
  references: Reference[];
  tags: { count: number; tag: string }[];
  total: number;
}

/** What a page says about itself, read before saving a link: to prefill the form. */
export interface LinkPreview {
  author: { name: string; url: string } | null;
  description: string;
  image: string | null;
  title: string;
  url: string;
  video: string | null;
}

/** An open `request` issue on the repo, read back as a reference: how far the UICapsule agent has taken it. */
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
 * Where a saved reference went: a signed-in account's (the admin's too) into the account; a visitor's
 * into a GitHub issue, which the UICapsule agent builds into the repo once it is labelled `ready`.
 */
export type SavedReference =
  | { reference: Reference; savedTo: "account" }
  | { issueUrl: string; savedTo: "github" };

export const referenceContract = {
  /** Builds one of the account's references with the UICapsule agent: into the account, or, for an admin, into a pull request. */
  build: protectedBase.input(referenceRefSchema).output(type<Reference>()),
  /** Saves a reference whose files are uploaded under the id `prepare` returned. */
  create: publicBase.input(createReferenceSchema).output(type<SavedReference>()),
  /** One of the signed-in user's references. */
  get: protectedBase.input(referenceRefSchema).output(type<Reference>()),
  /** The signed-in user's references, newest first. */
  list: protectedBase.output(type<Reference[]>()),
  /** Reads a page's title, note, author and media, to prefill a reference saved from a link. */
  preview: protectedBase.input(previewLinkSchema).output(type<LinkPreview>()),
  /** Searches the signed-in user's references by words and tags. */
  search: protectedBase.input(searchReferencesSchema).output(type<ReferenceSearch>()),
  /** Changes a saved reference's name, note, author or tags. */
  update: protectedBase.input(updateReferenceSchema).output(type<Reference>()),
  /** Starts a save: a new reference id and one signed upload URL per file. */
  prepare: publicBase
    .input(prepareReferenceSchema)
    .output(type<{ id: string; uploads: ReferenceFile[] }>()),
  /** Deletes one of the account's references and its files. */
  remove: protectedBase.input(referenceRefSchema).output(type<{ id: string }>()),
};
