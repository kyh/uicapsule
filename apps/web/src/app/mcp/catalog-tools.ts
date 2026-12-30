import { mcp } from "@orpc/mcp";
import { referenceSlug } from "@repo/contract/reference/reference-schema";
import { ORPCError, os } from "@orpc/server";
import { getReference, listReferences } from "@repo/service/reference/reference-service";
import { othersReferences, publicReference } from "@repo/service/reference/reference-showcase";
import { visibleComponent, visibleComponents } from "@repo/service/reference/component-showcase";
import type { AccountHolder } from "@repo/service/account/account-holder";
import { getAccount } from "@repo/service/user/account-service";
import { track } from "@vercel/analytics/server";
import { after } from "next/server";
import { z } from "zod";

import { reads } from "#/lib/agent/mcp-annotations.ts";
import { galleryToolMeta } from "#/lib/agent/mcp-app.ts";
import {
  bytesOf,
  componentDetail,
  galleryEntry,
  INLINE_SOURCE_MAX_BYTES,
  listNewest,
  ownAccount,
  parseEntryId,
  publicReferenceEntry,
  publishedEntry,
  publishedId,
  referenceEntry,
  searchEntries,
  searchResultSchema,
  uiDetailsSchema,
} from "#/lib/agent/mcp-catalog.ts";
import type { SearchQuery } from "#/lib/agent/mcp-catalog.ts";
import { toolError } from "#/lib/agent/mcp-guidance.ts";
import { signInOptional } from "#/lib/agent/mcp-sign-in.ts";
import { assetUrl } from "#/lib/assets.ts";
import { discoverySlugs } from "@repo/contract/reference/shared-tags";
import { getAllComponents, getShadcnRegistryItem } from "#/lib/references/component-data.ts";
import { siteConfig } from "#/lib/site-config.ts";

import { searchInput } from "#/lib/search/query.ts";
import { resolveResults } from "#/lib/search/account-results.ts";
import type { ResolvedResult } from "#/lib/search/account-results.ts";
import { agentSearch, InvalidImageError } from "#/lib/search/service.ts";
import type { SearchResult } from "#/lib/search/service.ts";

const invalidSearch = (error: Error) => {
  if (error instanceof InvalidImageError) {
    throw toolError("BAD_REQUEST", error.message, "Choose a smaller PNG, JPEG or WebP.");
  }

  throw error;
};

const staticGallery = async (skip: boolean) => {
  if (skip) {
    return [];
  }

  const all = await getAllComponents();

  return all.map(galleryEntry);
};

const isRanked = (input: { colors?: string[]; image?: string; query?: string }) =>
  Boolean(input.query) || input.image !== undefined || (input.colors?.length ?? 0) > 0;

const searchUiInput = searchInput.omit({ offset: true }).extend({
  kind: z
    .enum(["component", "capture"])
    .optional()
    .describe(
      "Only one kind of reference: component (working React, with its source) or capture (a saved screenshot, video or link nobody has built yet). Omit it for both.",
    ),
  limit: searchInput.shape.limit.describe("Most results to return."),
  mineOnly: z
    .boolean()
    .optional()
    .describe(
      "Only the user's own references, private ones included, each with its visibility. The answer's account has their username and how many more the UICapsule agent can build for them this month. Asks the user to sign in.",
    ),
  query: searchInput.shape.query.describe(
    'Free text describing what it does or looks like, e.g. "rotary dial" or "ios volume slider". It is matched by meaning as well as words, through AI on Vercel AI Gateway when enabled. An image or colors find similar-looking references. installable keeps to the gallery. Omit it to list newest first.',
  ),
  tags: z
    .array(z.string().trim().toLowerCase().min(1).max(40))
    .max(10)
    .optional()
    .describe(
      `Only results that carry every one of these tags. Every reference carries the ones that fit from this shared list: ${discoverySlugs.join(", ")}. The user's own references also carry the tags they typed.`,
    ),
});

const readCatalog = (title: string) => ({
  _meta: signInOptional,
  annotations: { ...reads, title },
  title,
});

const NOT_FOUND_ADVICE =
  "Call search_ui with what it does or looks like, then call get_ui_details with an id it returns.";

const publishedFor = async (viewer: AccountHolder | null) => {
  try {
    const components = await visibleComponents(viewer?.id ?? null);

    return components.map(publishedEntry);
  } catch (error) {
    console.error("[mcp] published components unavailable", error);

    return [];
  }
};

const referencesFor = async (viewer: AccountHolder | null) => {
  const [own, others] = await Promise.all([
    viewer === null ? [] : listReferences(viewer),
    othersReferences(viewer?.id ?? null),
  ]);

  return [...own.map(referenceEntry), ...others.map(publicReferenceEntry)];
};

const accountEntries = async (
  viewer: AccountHolder | null,
  { kind, mineOnly }: { kind: SearchQuery["kind"]; mineOnly: boolean },
) => {
  const [published, references] = await Promise.all([
    kind === "capture" ? [] : publishedFor(viewer),
    kind === "component" ? [] : referencesFor(viewer),
  ]);

  const all = [...published, ...references];

  return mineOnly
    ? all.filter((entry) =>
        entry.kind === "capture"
          ? entry.by === null
          : entry.by !== null && entry.by === viewer?.username,
      )
    : all;
};

const resolvedEntry = (found: ResolvedResult) => {
  if (found.kind === "featured") {
    return galleryEntry(found.result.component);
  }

  if (found.kind === "component") {
    return publishedEntry(found.component);
  }

  return found.kind === "own-capture"
    ? referenceEntry(found.reference)
    : publicReferenceEntry(found.reference);
};

const searchGuidance = (found: number, viewer: AccountHolder | null) => {
  if (found > 0) {
    return viewer === null
      ? "Signed out, so the user's own private references were not searched."
      : undefined;
  }

  return "Nothing matched. Try fewer or other words, drop tags or kind, or omit the query to list everything.";
};

const galleryDetail = async (slug: string) => {
  const all = await getAllComponents();
  const component = all.find((c) => c.slug === slug);

  after(async () => {
    await track("mcp_get", { found: Boolean(component), slug: slug.slice(0, 100) });
  });

  if (!component) {
    throw toolError("NOT_FOUND", `Nothing found for ${slug}`, NOT_FOUND_ADVICE);
  }

  return componentDetail(component, await getShadcnRegistryItem(slug));
};

const fileText = async (url: string) => {
  try {
    const response = await fetch(url);

    return response.ok ? await response.text() : null;
  } catch {
    return null;
  }
};

const sourceFiles = async (source: { key: string; path: string }[]) => {
  const files = await Promise.all(
    source.map(async (file) => {
      const url = assetUrl(file.key);

      return { content: await fileText(url), path: file.path, url };
    }),
  );

  const total = files.reduce((sum, file) => sum + bytesOf(file.content ?? ""), 0);

  return total > INLINE_SOURCE_MAX_BYTES
    ? files.map((file) => ({ ...file, content: null }))
    : files;
};

const pullCommand = (files: { path: string; url: string }[]) =>
  `curl --fail --create-dirs ${files.map(({ path, url }) => `-o "${path}" "${url}"`).join(" ")}`;

const publishedDetail = async (handle: string, slug: string, viewer: AccountHolder | null) => {
  const component = await visibleComponent(handle, slug, viewer?.id ?? null);

  if (!component) {
    throw toolError(
      "NOT_FOUND",
      `Nothing found for ${publishedId(handle, slug)}`,
      NOT_FOUND_ADVICE,
    );
  }

  const files = await sourceFiles(component.source);

  return {
    ...publishedEntry(component),
    files,
    guidance: files.every((file) => file.content !== null)
      ? "Write each file at its path; it has no install command. Its package.json names its dependencies."
      : `A file whose content is null was too large to send here. Pull every file by running this in a new folder of the project: ${pullCommand(files)}. Its package.json names its dependencies.`,
    previewUrl: component.previewUrl,
    captures: component.references.map(({ id, name }) => ({
      id: referenceSlug(id),
      name,
    })),
  };
};

const sharedReferenceDetail = async (id: string, viewer: AccountHolder | null) => {
  const reference = await publicReference(id);

  if (!reference) {
    throw viewer === null
      ? toolError(
          "UNAUTHORIZED",
          "No public capture has this id. If it is the user's own, sign in to read it.",
          "Ask the person to sign in or reconnect this server, then call get_ui_details again.",
        )
      : toolError("NOT_FOUND", `Nothing found for ${referenceSlug(id)}`, NOT_FOUND_ADVICE);
  }

  const { builds: components, ...shared } = reference;

  return {
    ...shared,
    by: reference.handle,
    components,
    guidance:
      "Someone else's public capture: look at every file and build from what it shows. Credit its author. It can't be changed or built by the UICapsule agent from this account; to keep it, save it with save_ui from its first link.",
    id: referenceSlug(reference.id),
    kind: "capture" as const,
    url: publicReferenceEntry(reference).url,
    visibility: "public" as const,
  };
};

const ownReference = async (viewer: AccountHolder, id: string) => {
  try {
    return await getReference(viewer, id);
  } catch (error) {
    if (error instanceof ORPCError && error.code === "NOT_FOUND") {
      return null;
    }

    throw error;
  }
};

const referenceDetail = async (id: string, viewer: AccountHolder | null) => {
  const reference = viewer && (await ownReference(viewer, id));

  if (!reference) {
    return await sharedReferenceDetail(id, viewer);
  }

  const { builds: components, ...own } = reference;

  return {
    ...own,
    by: null,
    components,
    guidance: components.some(({ status }) => status === "ready")
      ? "Already built: components names what was made from it. Build it again only if the person asks, as a new component under a slug of its own."
      : "Not built yet. To build it: look at every file and the element spec, build it as a component, then publish it with the publishing tools, passing this id in captureIds to publish_ui.",
    id: referenceSlug(reference.id),
    kind: "capture" as const,
    url: referenceEntry(reference).url,
  };
};

interface Asked {
  kind: SearchQuery["kind"];
  mineOnly: boolean;
  payer: string;
  viewer: AccountHolder | null;
}

const rankedResults = async (results: SearchResult[], viewer: AccountHolder | null) => {
  const resolved = await resolveResults(results, viewer);

  return {
    results: resolved.map(resolvedEntry),
    total: (results[0]?.total ?? 0) - (results.length - resolved.length),
  };
};

const unindexedResults = async (
  input: z.infer<typeof searchUiInput>,
  {
    entries,
    galleryAsked,
  }: { entries: Awaited<ReturnType<typeof accountEntries>>; galleryAsked: boolean },
) => {
  const visual = input.image !== undefined || (input.colors?.length ?? 0) > 0;
  const gallery = await staticGallery(visual || !galleryAsked || input.installable !== undefined);

  return searchEntries([...gallery, ...(visual ? [] : entries)], input);
};

const searchUi = async (
  input: z.infer<typeof searchUiInput>,
  { kind, mineOnly, payer, viewer }: Asked,
) => {
  const ranked = isRanked(input);
  const scope = { kind, mineOnly, viewerId: viewer?.id ?? null };
  const galleryAsked = !mineOnly && kind !== "capture";

  const indexed =
    ranked || galleryAsked
      ? await agentSearch({ ...input, offset: 0 }, payer, ranked ? scope : undefined).catch(
          invalidSearch,
        )
      : { results: [] };

  if (ranked && indexed) {
    return await rankedResults(indexed.results, viewer);
  }

  const entries =
    input.installable === undefined ? await accountEntries(viewer, { kind, mineOnly }) : [];

  if (!indexed) {
    return await unindexedResults(input, { entries, galleryAsked });
  }

  const featured = indexed.results.map((result) =>
    result.kind === "featured" ? [galleryEntry(result.component)] : [],
  );

  const listed = listNewest(featured.flat(), entries, input);
  const [first] = indexed.results;

  return { ...listed, total: listed.total + (first?.total ?? 0) - indexed.results.length };
};

/**
 * The read side, one tool per action across components and references: `search_ui` and `get_ui_details`. Both
 * answer anyone, with what is featured or public; signed in (`viewer`), they also reach the viewer's
 * own private references, and nobody else's. `payer` is who `search_ui`'s paid searches count against.
 */
export const catalogTools = (viewer: AccountHolder | null, payer: string) => ({
  get_ui_details: os
    .meta(
      mcp.tool({
        ...readCatalog("Get UI details"),
        description: `Everything about one reference search_ui found, by its id. A gallery component comes with its install command, npm dependencies and the source of every file it ships; a component an account published with its source, its live preview and the captures it was made from. Source over ${INLINE_SOURCE_MAX_BYTES / 1000} KB is not sent: its files come without content, and guidance gives the command that pulls them into the project. A library we only showcase comes with the commands that list and install its author's items instead of files. A capture comes with its note, tags, what a vision model saw in it (visualDescription), who made the original, links, the page it came from, the components made from it and its files; the user's own also with the picked element's selector, HTML and spec, and how far each component being made from it is. Its files: screenshots come back as images to look at, and a video as sheets of frames labelled with their times, one across the whole clip and one of its busiest moment 0.05s apart, beside its URL: read the motion, its order and its timing off them.`,
      }),
    )
    .input(
      z.object({
        id: z
          .string()
          .min(1)
          .describe(
            'The id field of a search_ui result, copied exactly: a gallery component\'s slug ("card-stack"), "@<username>/<slug>" for a published component, or a capture\'s "ref_" id.',
          ),
      }),
    )
    .output(uiDetailsSchema)
    .handler(async ({ input: { id } }) => {
      const target = parseEntryId(id);

      if (target.kind === "capture") {
        return await referenceDetail(target.id, viewer);
      }

      if (target.kind === "published") {
        return await publishedDetail(target.handle, target.slug, viewer);
      }

      return await galleryDetail(target.slug);
    }),

  search_ui: os
    .meta(
      mcp.tool({
        ...readCatalog("Search UI"),
        _meta: { ...galleryToolMeta, ...signInOptional },
        description: `Search ${siteConfig.name}'s references by what they do or look like. A reference is a working component with its source, or a capture: a screenshot, video or link someone saved and nobody has built yet; kind says which. It covers the gallery, what accounts made public and, signed in, the user's own private references, ranked together. Pass mineOnly for only the user's own, with their username and how many more the UICapsule agent can build for them this month. An empty query lists everything, newest first. Hosts that render MCP Apps show the results as a browsable gallery.`,
      }),
    )
    .input(searchUiInput)
    .output(searchResultSchema)
    .handler(async ({ input }) => {
      const { kind, mineOnly = false } = input;

      if (mineOnly && viewer === null) {
        throw toolError(
          "UNAUTHORIZED",
          "Sign in to list the account's own UI.",
          "Ask the person to sign in or reconnect this server, then call search_ui again.",
        );
      }

      const account =
        mineOnly && viewer !== null ? ownAccount(await getAccount(viewer)) : undefined;

      const found = await searchUi(input, { kind, mineOnly, payer, viewer });

      after(async () => {
        await track("mcp_search", {
          kind: kind ?? "",
          hasImage: Boolean(input.image),
          results: found.results.length,
          signedIn: viewer !== null,
          tags: input.tags?.join(",") ?? "",
        });
      });

      return {
        ...found,
        account,
        guidance: searchGuidance(found.total, viewer),
        signedIn: viewer !== null,
      };
    }),
});
