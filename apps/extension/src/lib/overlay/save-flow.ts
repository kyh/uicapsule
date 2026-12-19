import { referenceFieldsSchema, splitTags } from "@repo/contract/reference/reference-schema";
import type { Rect } from "@repo/inspector/geometry";
import type { z } from "zod";

import { htmlFor, selectorFor, videoFor, videoSource } from "../element.ts";
import {
  fileResultSchema,
  linkResultSchema,
  saveResultSchema,
  sessionSchema,
} from "../messages.ts";
import type { Draft, Encoded, FileResult, LinkResult, WorkerRequest } from "../messages.ts";
import { neutralName, suggestName } from "../name.ts";
import { recordVideo } from "../record.ts";
import type { CapturedPost } from "@repo/contract/reference/captured-post";

import { capturePost, sitePost } from "../sources/capture-post.ts";
import { specFor } from "../spec.ts";
import { preferencesItem } from "../storage.ts";
import type { FieldErrors, FieldKey, Fields, VideoChip } from "./save-dialog.tsx";

const FIELD_PATHS = new Map<string, FieldKey>([
  ["author.name", "authorName"],
  ["author.url", "authorUrl"],
  ["credit.name", "creditName"],
  ["credit.url", "creditUrl"],
  ["description", "description"],
  ["name", "name"],
  ["tags", "tags"],
]);

/** What a capture is taken from: the selected element (when there is one) and its box. */
export interface Picked {
  element?: Element;
  label: string;
  rect: Rect;
}

const ask = async <T extends z.ZodType>(request: WorkerRequest, schema: T) =>
  schema.parse(await browser.runtime.sendMessage(request));

const sizeLabel = (base64: string) => `${((base64.length * 3) / 4 / 1024 / 1024).toFixed(1)} MB`;

/** Screenshots `rect` of the viewport through the background worker. */
export const captureRect = async (rect: Rect) =>
  await ask(
    {
      rect,
      type: "capture",
      viewport: { height: window.innerHeight, width: window.innerWidth },
    },
    fileResultSchema,
  );

/** The image or video a right-click was on, found again by its source. */
export const mediaFor = (src: string) => {
  const media = [...document.querySelectorAll("video, img")].find(
    (element) =>
      (element instanceof HTMLVideoElement || element instanceof HTMLImageElement) &&
      (element.currentSrc === src || element.src === src),
  );

  const source = [...document.querySelectorAll("video source")].find(
    (element) => element instanceof HTMLSourceElement && element.src === src,
  );

  return media ?? source?.parentElement ?? undefined;
};

/**
 * Attaches the picked video, if there is one and video is on in Settings: its file when the
 * background can fetch it, else a few seconds recorded from the page, else a link to it.
 */
export const attachVideo = async (
  element: Element | undefined,
  onChip: (chip: VideoChip) => void,
) => {
  const { video: wanted } = await preferencesItem.getValue();
  const target = element && wanted ? videoFor(element) : undefined;

  if (!target) {
    return { links: [], video: null };
  }

  const source = videoSource(target);
  onChip({ state: "working", text: "Getting the video…" });

  let result: FileResult = { ok: false, reason: "" };

  if (source.kind === "file") {
    result = await ask({ src: source.src, type: "video" }, fileResultSchema);
  }

  if (!result.ok) {
    onChip({ state: "working", text: "Recording a few seconds…" });
    result = await recordVideo(target);
  }

  if (result.ok) {
    onChip({ state: "attached", text: `Video · ${sizeLabel(result.file.base64)}` });

    return { links: [], video: result.file };
  }

  onChip({ state: "linked", text: source.kind === "file" ? "Video linked" : "Video not attached" });

  return { links: source.kind === "file" ? [source.src] : [], video: null };
};

const emptyFields = {
  authorName: "",
  authorUrl: "",
  creditName: "",
  creditUrl: "",
  description: "",
  name: "",
  tags: "",
} satisfies Fields;

const POST_NAME_MAX = 80;

const suggested = (picked: Picked) => {
  const post = postFor(picked);
  const text = post?.text.replaceAll(/\s+/gu, " ").trim() ?? "";
  const said = post === undefined || post.title === "" ? text : post.title;

  return said === "" ? suggestName(picked.element) : said.slice(0, POST_NAME_MAX).trim();
};

/**
 * The dialog's fields as it opens: a name from what was picked (a post's title or text), and who
 * made it when the page says (on X, the post's author).
 */
export const initialFields = (picked: Picked) => {
  const author = capturePost(picked.element)?.author;

  return {
    ...emptyFields,
    authorName: author?.name ?? "",
    authorUrl: author?.url ?? "",
    name: suggested(picked),
  } satisfies Fields;
};

const draftName = (typed: string, picked: Picked, signedIn: boolean) => {
  const name = typed.trim();

  if (signedIn) {
    return name === suggested(picked) ? "" : name;
  }

  return name === "" ? neutralName(picked.element) : name;
};

/** The account saves go to, asked of the background, which holds the service's cookie. */
export const checkSession = async () => await ask({ type: "session" }, sessionSchema);

/**
 * The reference as the background saves it, plus the field errors that stop it from saving. Credit
 * goes only with an anonymous save, since a signed-in save belongs to its account. `source.post` is
 * everything the page says about what was saved (on X, the post's text, author and media), so the
 * service fills blanks from it before fetching anything itself.
 */
export const draftFor = async (
  fields: Fields,
  picked: Picked,
  links: string[],
  signedIn: boolean,
) => {
  const { html } = await preferencesItem.getValue();

  const draft = {
    author: { name: fields.authorName, url: fields.authorUrl },
    credit: signedIn ? undefined : { name: fields.creditName, url: fields.creditUrl },
    description: fields.description,
    name: draftName(fields.name, picked, signedIn),
    links,
    source: {
      html: picked.element && html ? htmlFor(picked.element) : undefined,
      post: capturePost(picked.element),
      selector: picked.element ? selectorFor(picked.element) : undefined,
      spec: picked.element && html ? specFor(picked.element) : undefined,
      url: location.href,
    },
    tags: signedIn ? splitTags(fields.tags) : [],
  } satisfies Draft;

  const parsed = referenceFieldsSchema.safeParse(draft);
  const errors: FieldErrors = {};

  for (const issue of parsed.error?.issues ?? []) {
    const key = FIELD_PATHS.get(issue.path.join("."));

    if (key !== undefined) {
      errors[key] ??= issue.message;
    }
  }

  return { draft, errors, ok: parsed.success };
};

export const saveDraft = async (draft: Draft, files: Encoded[]) =>
  await ask({ draft, files, type: "save" }, saveResultSchema);

/**
 * The post a pick lands in, wherever in it (a tweet, a pin, a Dribbble shot): capturing one saves
 * that post, as the site shows it, rather than a screenshot of it. A whole-page or visible-area
 * capture is never one.
 */
export const postFor = (picked: Picked) =>
  picked.element === undefined ? undefined : sitePost(picked.element);

/**
 * Saves a post the way the service keeps links: once per post, a second save adding the tags it
 * lacked, its media brought in the background.
 */
export const savePost = async (draft: Draft, post: CapturedPost) => {
  try {
    return await ask(
      {
        author: draft.author,
        description: draft.description,
        name: draft.name,
        post,
        tags: draft.tags,
        type: "saveLink",
      },
      linkResultSchema,
    );
  } catch (error) {
    return {
      ok: false,
      reason: error instanceof Error ? error.message : "Something went wrong. Try again.",
      signedOut: false,
    } satisfies LinkResult;
  }
};

/** The toast once a post is saved: new, given new tags, or already kept as it was. */
export const postSavedTitle = (outcome: Extract<LinkResult, { ok: true }>["outcome"]) =>
  ({
    added: "Added the new tags",
    kept: "Already in your references",
    saved: "Saved to your references",
  })[outcome];

/** What the dialog says was picked: the post it is part of, or the element and the site. */
export const whereFor = (picked: Picked) => {
  const post = postFor(picked);
  const site = location.host.replace(/^www\./u, "");

  if (post === undefined) {
    return `${picked.label} on ${site}`;
  }

  return post.author === null ? `A post on ${site}` : `${post.author.name}'s post on ${site}`;
};
