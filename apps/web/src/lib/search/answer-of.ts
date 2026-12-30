import { profilePath } from "@repo/contract/reference/component-schema";
import type { ReferenceFile } from "@repo/contract/reference/reference-contract";
import { referenceSlug } from "@repo/contract/reference/reference-schema";
import { searchableTags } from "@repo/contract/reference/shared-tags";

import type { ResolvedResult } from "./account-results.ts";
import type { SearchAnswer } from "./search-answer.ts";

const coverOf = (files: ReferenceFile[]) => {
  const [file] = files;

  return (
    file && {
      type: file.contentType.startsWith("video/") ? ("video" as const) : ("image" as const),
      url: file.url,
    }
  );
};

/**
 * A search result as `/api/search` answers it: a private component opens on its owner's profile. Its
 * tags include the shared ones, since the gallery filters the answer by them in the browser.
 */
export const answerOf = (found: ResolvedResult) => {
  if (found.kind === "featured") {
    const { colors, id, name, preview, tags } = found.result;

    return { colors, name, preview, slug: id, tags };
  }

  if (found.kind === "component") {
    const { handle, name, path, previewUrl, slug, tags, visibility } = found.component;
    const isPublic = visibility === "public";

    return {
      card: {
        frame: previewUrl,
        href: isPublic ? path : `${profilePath(handle)}#${slug}`,
        label: isPublic ? `@${handle}` : "Yours",
      },
      name,
      slug: found.id,
      tags: searchableTags(tags),
    } satisfies SearchAnswer;
  }

  const { files, id, name, tags, visualTags } = found.reference;
  const label = found.kind === "own-capture" ? "Yours" : `@${found.reference.handle}`;

  return {
    card: {
      cover: coverOf(files),
      href: `/ui/${referenceSlug(id)}`,
      label,
    },
    name,
    slug: referenceSlug(id),
    tags: searchableTags(tags, visualTags),
  } satisfies SearchAnswer;
};
