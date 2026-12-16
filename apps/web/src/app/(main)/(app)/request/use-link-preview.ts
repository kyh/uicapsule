import { useRef, useState } from "react";
import { z } from "zod";
import type { LinkPreview } from "@repo/contract/reference/reference-contract";

import { client } from "#/orpc/react.tsx";

import { splitLines } from "./request-form-schema.ts";

const mediaHint = (preview: LinkPreview) => {
  if (preview.video !== null) {
    return "Read the link. With nothing attached, its video is saved with it.";
  }

  if (preview.image !== null) {
    return "Read the link. With nothing attached, its image is saved with it.";
  }

  return "Read the link. It has no image or video to bring along.";
};

type FillKey = "author.name" | "author.url" | "description" | "name";

/**
 * Reads the first link once it's typed and fills the blank fields from it, with a hint saying what
 * came along. Each link is read once.
 */
export const useLinkPreview = (
  getLinks: () => string,
  getValue: (key: FillKey) => string,
  setValue: (key: FillKey, value: string) => void,
  enabled: boolean,
) => {
  const [hint, setHint] = useState<string | null>(null);
  const previewed = useRef("");

  const read = async () => {
    const [link] = splitLines(getLinks());

    if (!enabled || link === undefined || link === previewed.current) {
      return;
    }

    if (!z.url().safeParse(link).success) {
      return;
    }

    previewed.current = link;
    setHint("Reading the link…");

    try {
      const preview = await client.reference.preview({ url: link });

      const fill = (key: FillKey, value: string) => {
        if (value !== "" && getValue(key) === "") {
          setValue(key, value);
        }
      };

      fill("name", preview.title);
      fill("description", preview.description);
      fill("author.name", preview.author?.name ?? "");
      fill("author.url", preview.author?.url ?? "");
      setHint(mediaHint(preview));
    } catch {
      setHint("Couldn't read that link. It's saved as a link.");
    }
  };

  return { hint, read };
};
