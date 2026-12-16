import {
  REFERENCE_MAX_FILE_BYTES,
  REFERENCE_MAX_FILES,
} from "@repo/contract/reference/reference-schema";
import type { ReferenceFileKind } from "@repo/contract/reference/reference-schema";

import { posterFrom } from "#/lib/video-poster.ts";

/** A file picked for a reference, with its local preview and the name it's stored under. */
export interface Attachment {
  error?: string;
  file: File;
  id: string;
  kind: ReferenceFileKind;
  name: string;
  previewUrl: string;
  storedName: string;
}

export const ATTACHMENT_ACCEPT =
  "image/gif,image/jpeg,image/png,image/webp,video/mp4,video/quicktime,video/webm";

export const ATTACHMENT_MAX_MB = Math.round(REFERENCE_MAX_FILE_BYTES / 1024 / 1024);

/** The files to upload: the kept attachments, led by a still when they are all videos and room is left. */
export const filesToSave = async (kept: Attachment[]) => {
  const files = kept.map((a) => new File([a.file], a.storedName, { type: a.file.type }));
  const firstVideo = kept.find((a) => a.kind === "video");
  const onlyVideos = kept.every((a) => a.kind === "video");

  if (!firstVideo || !onlyVideos || files.length >= REFERENCE_MAX_FILES) {
    return files;
  }

  const poster = await posterFrom(firstVideo.file, REFERENCE_MAX_FILE_BYTES);

  return poster ? [poster, ...files] : files;
};
