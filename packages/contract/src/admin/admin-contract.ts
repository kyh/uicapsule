import { type } from "@orpc/contract";

import { protectedBase } from "../base.ts";
import type { Capture } from "../capture/capture-contract.ts";
import { captureRefSchema } from "../capture/capture-schema.ts";
import {
  declineSchema,
  queueFilterSchema,
  reviewSchema,
  submissionFilterSchema,
} from "./admin-schema.ts";

/** A capture in the public queue, with who asked to be credited. */
export interface QueuedCapture extends Capture {
  credit: { name: string; url: string | null } | null;
}

/** A public component asking to be featured, as the admin reviews it. */
export interface Submission {
  component: {
    description: string;
    handle: string;
    id: string;
    name: string;
    path: string;
    previewUrl: string;
    slug: string;
  };
  cover: string | null;
  feedback: string | null;
  /** The build's own `cover.mp4`, which featuring uses when no cover is given. */
  suggestedCover: string | null;
  status: "featured" | "on_review" | "rejected";
  submittedAt: Date;
}

/** Admin only: the public build queue and the gallery's submissions. */
export const adminContract = {
  /** Starts the UICapsule agent on a public capture; it opens a pull request against the repo. */
  accept: protectedBase.input(captureRefSchema).output(type<QueuedCapture>()),
  /** Declines a public capture without building it. */
  decline: protectedBase.input(declineSchema).output(type<QueuedCapture>()),
  /** The public build queue, oldest first, filtered by build status. */
  queue: protectedBase.input(queueFilterSchema).output(type<QueuedCapture[]>()),
  /** Features a submission in the gallery, or rejects it with feedback for its author. */
  review: protectedBase.input(reviewSchema).output(type<Submission>()),
  /** Submissions, oldest first, filtered by review status. */
  submissions: protectedBase.input(submissionFilterSchema).output(type<Submission[]>()),
};
