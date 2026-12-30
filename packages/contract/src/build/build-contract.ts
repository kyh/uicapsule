import { type } from "@orpc/contract";

import { protectedBase } from "../base.ts";
import type { Visibility } from "../visibility.ts";
import { buildRefSchema, setVisibilitySchema } from "./build-schema.ts";

/**
 * A published build as its owner sees it, with the references it was made from. `previewUrl` opens
 * even while it is private.
 */
export interface OwnBuild {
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

export const buildContract = {
  /** The signed-in user's published builds, newest first. */
  list: protectedBase.output(type<OwnBuild[]>()),
  /** Makes a build public or private. */
  setVisibility: protectedBase.input(setVisibilitySchema).output(type<OwnBuild>()),
  /** Takes a build down and deletes every bundle uploaded for it. */
  unpublish: protectedBase.input(buildRefSchema).output(type<{ slug: string }>()),
};
