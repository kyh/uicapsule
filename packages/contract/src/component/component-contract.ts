import { type } from "@orpc/contract";

import { protectedBase } from "../base.ts";
import { componentRefSchema, setVisibilitySchema } from "./component-schema.ts";

/** A content component as its owner sees it. `previewUrl` opens even while it is private. */
export interface OwnComponent {
  build: string;
  createdAt: Date;
  description: string;
  handle: string;
  name: string;
  path: string;
  previewUrl: string;
  slug: string;
  tags: string[];
  updatedAt: Date;
  visibility: "private" | "public";
}

export const componentContract = {
  /** The signed-in user's content components, newest first. */
  list: protectedBase.output(type<OwnComponent[]>()),
  /** Makes a component public or private. */
  setVisibility: protectedBase.input(setVisibilitySchema).output(type<OwnComponent>()),
  /** Takes the component down and deletes every build of it. */
  unpublish: protectedBase.input(componentRefSchema).output(type<{ slug: string }>()),
};
