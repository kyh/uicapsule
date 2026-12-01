import { type } from "@orpc/contract";

import { protectedBase, publicBase } from "../base.ts";
import { captureRefSchema, createCaptureSchema, prepareCaptureSchema } from "./capture-schema.ts";

export interface CaptureFile {
  contentType: string;
  name: string;
  url: string;
}

/**
 * Where a capture is in its build. `agent` is the UICapsule agent, which opens a pull request for a
 * public capture and publishes into its owner's account for theirs; `owner` is the owner's own agent.
 */
export type CaptureBuild =
  | { status: "queued" }
  | { builder: "agent" | "owner"; status: "building" }
  | {
      builder: "agent" | "owner";
      component: { name: string; slug: string } | null;
      pullRequestUrl: string | null;
      status: "built";
    }
  | { builder: "agent" | "owner"; error: string; status: "failed" }
  | { status: "declined" };

/** A capture as its owner and their agent read it. File URLs are public but unguessable. */
export interface Capture {
  build: CaptureBuild | null;
  createdAt: Date;
  description: string;
  files: CaptureFile[];
  id: string;
  name: string;
  references: string[];
  source: { html: string | null; selector: string | null; url: string } | null;
}

/** Where a saved capture went: the public build queue when nobody is signed in, else the account's own. */
export type SavedCapture = { id: string; queue: "public" } | { capture: Capture; queue: "private" };

export const captureContract = {
  /** Builds one of the account's captures with the UICapsule agent, into the account. */
  build: protectedBase.input(captureRefSchema).output(type<Capture>()),
  /** Saves a capture whose files are uploaded under the id `prepare` returned. */
  create: publicBase.input(createCaptureSchema).output(type<SavedCapture>()),
  /** One of the signed-in user's captures. */
  get: protectedBase.input(captureRefSchema).output(type<Capture>()),
  /** The signed-in user's captures, newest first. */
  list: protectedBase.output(type<Capture[]>()),
  /** Starts a save: a new capture id and one signed upload URL per file. */
  prepare: publicBase
    .input(prepareCaptureSchema)
    .output(type<{ id: string; uploads: CaptureFile[] }>()),
  /** Deletes one of the account's captures and its files. */
  remove: protectedBase.input(captureRefSchema).output(type<{ id: string }>()),
};
