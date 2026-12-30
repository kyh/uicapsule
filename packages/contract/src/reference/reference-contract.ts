import { type } from "@orpc/contract";

import { protectedBase, publicBase } from "../base.ts";
import type { Visibility } from "../visibility.ts";
import type { CapturedPost } from "./captured-post.ts";
import type { ElementSpec } from "./element-spec.ts";
import { componentRefSchema, setVisibilitySchema } from "./component-schema.ts";
import type { ReferenceStatus } from "./reference-schema.ts";
import {
  referenceRefSchema,
  createReferenceSchema,
  prepareReferenceSchema,
  previewLinkSchema,
  saveLinkSchema,
  updateReferenceSchema,
} from "./reference-schema.ts";

export interface ReferenceFile {
  contentType: string;
  name: string;
  url: string;
}

/**
 * One build of a reference, by the UICapsule agent (`agent`) or the owner's own agent (`owner`), and
 * where it goes: into the owner's account (`published`, until it is taken down), or, for an admin's reference
 * the agent builds, into a pull request on the repository (`pullRequestUrl` once it is open). Its
 * `status` moves as `@repo/contract/reference/build-status` says. A build the UICapsule agent runs,
 * or ran and failed, names its agent `sessionId`, whose steps its owner can stream; a queued build
 * has none yet, and the owner's own agent never has one.
 */
export type ReferenceBuild = {
  builder: "agent" | "owner";
  createdAt: Date;
  id: string;
  target: BuildTarget;
} & (
  | { status: "queued" }
  | { sessionId: string; status: "building" }
  | {
      published: { name: string; slug: string } | null;
      pullRequestUrl: string | null;
      status: "ready";
    }
  | { error: string; sessionId: string | null; status: "failed" }
);

/** Where a build goes: the owner's account (every build but one), or a pull request on the repo. */
export type BuildTarget = "account" | "repository";

/**
 * A reference as its owner and their agent read it. File URLs are public but unguessable. `status` is
 * where it is after its save (see `ReferenceStatus`): its media and blank fields are still
 * arriving while it is `saved` or `enriching`. `post` is what its page said about itself (see
 * `CapturedPost`), captured by the extension or read on save. `visualDescription` is what the model
 * saw in its files, or null until it has looked, and `visualTags` the shared tags it picked for them. `builds` is every build made from it, newest first.
 */
export interface Reference {
  author: { name: string; url: string } | null;
  builds: ReferenceBuild[];
  createdAt: Date;
  description: string;
  files: ReferenceFile[];
  id: string;
  name: string;
  links: string[];
  post: CapturedPost | null;
  source: {
    html: string | null;
    selector: string | null;
    spec: ElementSpec | null;
    url: string;
  } | null;
  status: ReferenceStatus;
  tags: string[];
  visibility: Visibility;
  visualDescription: string | null;
  visualTags: string[];
}

/**
 * A public reference as anyone reads it: what its owner wrote and saved, who made the original, and
 * the public builds made from it. The captured markup, selector, styles and page text stay with the
 * owner, since a page may have shown them something private.
 */
export interface PublicReference extends Pick<
  Reference,
  | "author"
  | "createdAt"
  | "description"
  | "files"
  | "id"
  | "links"
  | "name"
  | "tags"
  | "visualDescription"
  | "visualTags"
> {
  builds: { name: string; path: string }[];
  handle: string;
  ratio: number | null;
  source: { url: string } | null;
}

/**
 * A reference as its owner's list shows it, without the captured markup, spec and post, which run
 * to 48KB each. `ratio` is the picked element's width / height.
 */
export interface ReferenceSummary extends Omit<Reference, "post" | "source"> {
  ratio: number | null;
  source: { url: string } | null;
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

/**
 * A published component as its owner sees it, with the references it was made from. `previewUrl` opens
 * even while it is private.
 */
export interface OwnComponent {
  createdAt: Date;
  description: string;
  handle: string;
  name: string;
  path: string;
  previewUrl: string;
  references: { id: string; name: string }[];
  slug: string;
  tags: string[];
  updatedAt: Date;
  visibility: Visibility;
}

export const referenceContract = {
  /**
   * Starts a new build of one of the account's references with the UICapsule agent: into the account,
   * or, for an admin, into a pull request. A reference may have many; each counts against the quota.
   */
  build: protectedBase.input(referenceRefSchema).output(type<Reference>()),
  /** The signed-in user's published components, newest first. */
  components: protectedBase.output(type<OwnComponent[]>()),
  /** Saves a reference whose files are uploaded under the id `prepare` returned. */
  create: publicBase.input(createReferenceSchema).output(type<SavedReference>()),
  /** One of the signed-in user's references. */
  get: protectedBase.input(referenceRefSchema).output(type<Reference>()),
  /** The signed-in user's references, newest first. */
  list: protectedBase.output(type<ReferenceSummary[]>()),
  /** Reads a page's title, note, author and media, to prefill a reference saved from a link. */
  preview: protectedBase.input(previewLinkSchema).output(type<LinkPreview>()),
  /** Changes a saved reference's name, note, author or tags, or who may see it. */
  update: protectedBase.input(updateReferenceSchema).output(type<Reference>()),
  /** Starts a save: a new reference id and one signed upload URL per file. */
  prepare: publicBase
    .input(prepareReferenceSchema)
    .output(type<{ id: string; uploads: ReferenceFile[] }>()),
  /**
   * Keeps a link in the signed-in account, once per page: the reference already saved for it
   * (`existing`, with any of `tags` it lacked added, named in `added`), or a new one. Refused when
   * those tags would take a kept one past the ten it holds. Never files a request, so a lapsed session fails instead.
   */
  saveLink: protectedBase
    .input(saveLinkSchema)
    .output(type<{ added: string[]; existing: boolean; reference: Reference }>()),
  /** Deletes one of the account's references and its files. */
  remove: protectedBase.input(referenceRefSchema).output(type<{ id: string }>()),
  /** Makes a published component public or private. */
  setComponentVisibility: protectedBase.input(setVisibilitySchema).output(type<OwnComponent>()),
  /** Takes a published component down and deletes every bundle uploaded for it. */
  unpublish: protectedBase.input(componentRefSchema).output(type<{ slug: string }>()),
};
