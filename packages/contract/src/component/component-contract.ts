import { type } from "@orpc/contract";

import { protectedBase } from "../base.ts";
import {
  componentRefSchema,
  createUploadSchema,
  prepareSchema,
  publishSchema,
  setVisibilitySchema,
} from "./component-schema.ts";

/** One file of a build and the signed URL it is PUT to. */
interface UploadSlot {
  contentType: string;
  path: string;
  url: string;
}

/** A content component as its owner sees it. `previewUrl` opens even while it is private. */
export interface OwnComponent {
  build: string;
  description: string;
  handle: string;
  name: string;
  path: string;
  previewUrl: string;
  slug: string;
  submission: { feedback: string | null; status: "featured" | "on_review" | "rejected" } | null;
  tags: string[];
  updatedAt: Date;
  visibility: "private" | "public";
}

export const componentContract = {
  /** Signed upload URLs for a build's files. Files already uploaded for this build are skipped. */
  createUpload: protectedBase.input(createUploadSchema).output(type<{ uploads: UploadSlot[] }>()),
  /** The signed-in user's content components, newest first. */
  list: protectedBase.output(type<OwnComponent[]>()),
  /**
   * Checks the account may publish this slug, and starts a build: its id, and the public URL its
   * files will live under, which the bundler needs as its asset base before it builds.
   */
  prepare: protectedBase.input(prepareSchema).output(type<{ assetBase: string; build: string }>()),
  /** Points the slug at an uploaded build, creating the component, private, on first publish. */
  publish: protectedBase.input(publishSchema).output(type<OwnComponent>()),
  /** Makes a component public or private. Making it private withdraws a submission. */
  setVisibility: protectedBase.input(setVisibilitySchema).output(type<OwnComponent>()),
  /** Asks for a public component to be featured in the gallery. */
  submit: protectedBase.input(componentRefSchema).output(type<OwnComponent>()),
  /** Takes the component down and deletes every build of it. */
  unpublish: protectedBase.input(componentRefSchema).output(type<{ slug: string }>()),
};
