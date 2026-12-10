import { referenceFieldsSchema, splitTags } from "@repo/contract/reference/reference-schema";
import type { Rect } from "@repo/inspector/geometry";
import type { z } from "zod";

import { htmlFor, selectorFor, videoFor, videoSource } from "../element.ts";
import { fileResultSchema, saveResultSchema, sessionSchema } from "../messages.ts";
import type { Draft, Encoded, FileResult, WorkerRequest } from "../messages.ts";
import { neutralName, suggestName } from "../name.ts";
import { recordVideo } from "../record.ts";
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

const metaContent = (selector: string) =>
  document.querySelector(selector)?.getAttribute("content")?.trim() ?? "";

const pageAuthor = () => {
  const handle = metaContent('meta[name="twitter:creator"]').replace(/^@/u, "");
  const name = metaContent('meta[name="author"]') || (handle ? `@${handle}` : "");
  const articleAuthor = metaContent('meta[property="article:author"]');

  const handleUrl = handle ? `https://x.com/${handle}` : "";
  const url = /^https?:\/\//u.test(articleAuthor) ? articleAuthor : handleUrl;

  return { name: name.slice(0, 80), url: name ? url : "" };
};

/** The dialog's fields as it opens: a name from what was picked, and who made the page when it says. */
export const initialFields = (picked: Picked) => {
  const author = pageAuthor();

  return {
    ...emptyFields,
    authorName: author.name,
    authorUrl: author.url,
    name: suggestName(picked.element),
  } satisfies Fields;
};

const draftName = (typed: string, picked: Picked, signedIn: boolean) => {
  const name = typed.trim();

  if (signedIn) {
    return name === suggestName(picked.element) ? "" : name;
  }

  return name === "" ? neutralName(picked.element) : name;
};

/** The account saves go to, asked of the background, which holds the service's cookie. */
export const checkSession = async () => await ask({ type: "session" }, sessionSchema);

/**
 * The reference as the background saves it, plus the field errors that stop it from saving. Credit
 * goes only with an anonymous save, since a signed-in save belongs to its account.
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
