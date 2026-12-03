import "server-only";
import type { Capture, CaptureBuild } from "@repo/contract/capture/capture-contract";
import { captureContentType, captureFileKey } from "@repo/contract/capture/capture-schema";

import { assetsUrl } from "../storage/blob.ts";
import type { CaptureRecord } from "./capture-store.ts";

const buildOf = ({ build, component }: CaptureRecord) => {
  if (!build) {
    return null;
  }

  const { builder, status } = build;

  let view: CaptureBuild = {
    builder,
    component: component?.slug === undefined ? null : component,
    status: "built",
  };

  if (status === "building") {
    view = { builder, status };
  } else if (status === "failed") {
    view = { builder, error: build.error ?? "The build failed", status };
  }

  return view;
};

/** A capture as its owner and their agent read it. */
export const captureView = (record: CaptureRecord) => {
  const { capture } = record;
  const base = assetsUrl();

  return {
    build: buildOf(record),
    createdAt: capture.createdAt,
    description: capture.description,
    files: capture.files.map((name) => ({
      contentType: captureContentType(name) ?? "application/octet-stream",
      name,
      url: `${base}/${captureFileKey(capture.userId, capture.id, name)}`,
    })),
    id: capture.id,
    name: capture.name,
    references: capture.references,
    source:
      capture.pageUrl === null
        ? null
        : { html: capture.html, selector: capture.selector, url: capture.pageUrl },
  } satisfies Capture;
};
