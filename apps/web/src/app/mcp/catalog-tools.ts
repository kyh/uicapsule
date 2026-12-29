import { mcp } from "@orpc/mcp";
import { referenceSlug } from "@repo/contract/reference/reference-schema";
import { os } from "@orpc/server";
import { getReference, listReferences } from "@repo/service/reference/reference-service";
import { visibleComponent, visibleComponents } from "@repo/service/component/component-showcase";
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
  mergeSearch,
  ownAccount,
  parseEntryId,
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
import { discoverySlugs } from "#/lib/content/content-categories.ts";
import { getAllContent, getShadcnRegistryItem } from "#/lib/content/content-data.ts";
import { siteConfig } from "#/lib/site-config.ts";

import { searchInput } from "#/lib/search/query.ts";
import { agentSearch, InvalidImageError } from "#/lib/search/service.ts";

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

  const all = await getAllContent();

  return all.map(galleryEntry);
};

const hasGalleryFilter = (input: { image?: string; colors?: string[]; installable?: boolean }) =>
  input.image !== undefined || (input.colors?.length ?? 0) > 0 || input.installable !== undefined;

const searchUiInput = searchInput.omit({ offset: true }).extend({
  kind: z
    .enum(["component", "reference"])
    .optional()
    .describe(
      "Only components (built, installable or published) or only references (the user's saved ones; asks them to sign in). Omit it for both.",
    ),
  limit: searchInput.shape.limit.describe("Most results to return."),
  mineOnly: z
    .boolean()
    .optional()
    .describe(
      "Only the account's own UI: its references and the components it published, private ones included, each with its visibility. The answer's account has its username and the UICapsule agent builds it has left this month. Asks the user to sign in.",
    ),
  query: searchInput.shape.query.describe(
    'Free text describing what it does or looks like, e.g. "rotary dial" or "ios volume slider". Gallery search uses AI through Vercel AI Gateway when enabled. Image, color and installability filters search only the curated gallery. Account entries use text and tag matching. Omit it to list newest first.',
  ),
  tags: z
    .array(z.string().trim().toLowerCase().min(1).max(40))
    .max(10)
    .optional()
    .describe(
      `Only results that carry every one of these tags. Gallery tags: ${discoverySlugs.join(", ")}. References carry the user's own tags.`,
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

const accountEntries = async (viewer: AccountHolder | null, kind: SearchQuery["kind"]) => {
  const [published, references] = await Promise.all([
    kind === "reference" ? [] : publishedFor(viewer),
    kind === "component" || viewer === null
      ? []
      : listReferences(viewer).then((all) => all.map(referenceEntry)),
  ]);

  return [...published, ...references];
};

const ownSearchable = async (viewer: AccountHolder | null, kind: SearchQuery["kind"]) => {
  if (viewer === null) {
    throw toolError(
      "UNAUTHORIZED",
      "Sign in to list the account's own UI.",
      "Ask the person to sign in or reconnect this server, then call search_ui again.",
    );
  }

  const entries = await accountEntries(viewer, kind);

  return entries.filter(
    (entry) => entry.kind === "reference" || (entry.by !== null && entry.by === viewer.username),
  );
};

const searchGuidance = (found: number, viewer: AccountHolder | null, kind: SearchQuery["kind"]) => {
  if (found > 0) {
    return viewer === null && kind === undefined
      ? "Signed out, so the user's own references and private components were not searched."
      : undefined;
  }

  return "Nothing matched. Try fewer or other words, drop tags or kind, or omit the query to list everything.";
};

const galleryDetail = async (slug: string) => {
  const all = await getAllContent();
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
  };
};

const referenceDetail = async (id: string, viewer: AccountHolder | null) => {
  if (viewer === null) {
    throw toolError(
      "UNAUTHORIZED",
      "References are private: sign in to read this one.",
      "Ask the person to sign in or reconnect this server, then call get_ui_details again.",
    );
  }

  const reference = await getReference(viewer, id);

  return {
    ...reference,
    guidance: reference.builds.some((build) => build.status === "ready")
      ? "Already built: builds names what each build became. Build it again only if the person asks, as a new component under a slug of its own."
      : "Not built yet. To build it: look at every file and the element spec, build it as a component, then publish it with the publishing tools, passing this id to publish_ui.",
    id: referenceSlug(reference.id),
    kind: "reference" as const,
    url: referenceEntry(reference).url,
  };
};

/**
 * The read side, one tool per action across components and references: `search_ui` and `get_ui_details`. Both
 * answer anyone; signed in (`viewer`), they also reach the viewer's own references and private
 * components, and nobody else's. `payer` is who `search_ui`'s paid searches count against.
 */
export const catalogTools = (viewer: AccountHolder | null, payer: string) => ({
  get_ui_details: os
    .meta(
      mcp.tool({
        ...readCatalog("Get UI details"),
        description: `Everything about one result of search_ui, by its id: all its metadata and its source. A gallery component comes with its install command, npm dependencies and the source of every file it ships; a component an account published with its source and its live preview. Source over ${INLINE_SOURCE_MAX_BYTES / 1000} KB is not sent: its files come without content, and guidance gives the command that pulls them into the project. A library we only showcase comes with the commands that list and install its author's items instead of files. A reference (signed in, the user's own) comes with its note, tags, who made the original, links, the page it came from with the element's selector, HTML and spec when an element was picked, its build status and its files: screenshots come back as images to look at, a video as a URL to download and watch frame by frame, with the screenshot as its still.`,
      }),
    )
    .input(
      z.object({
        id: z
          .string()
          .min(1)
          .describe(
            'The id field of a search_ui result, copied exactly: a gallery component\'s slug ("card-stack"), "@<username>/<slug>" for a published component, or a reference\'s "ref_" id.',
          ),
      }),
    )
    .output(uiDetailsSchema)
    .handler(async ({ input: { id } }) => {
      const target = parseEntryId(id);

      if (target.kind === "reference") {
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
        description: `Search ${siteConfig.name} by what a component does or looks like: gallery components and components accounts published, and, signed in, the user's own references (components they saved and haven't built yet) and private components. Each result is tagged component or reference. Pass mineOnly for only the account's own UI, with its username and how many UICapsule agent builds it has left this month. An empty query lists everything, newest first. Hosts that render MCP Apps show the results as a browsable gallery.`,
      }),
    )
    .input(searchUiInput)
    .output(searchResultSchema)
    .handler(async ({ input }) => {
      const visual = hasGalleryFilter(input);

      const accountOnly = input.mineOnly === true || input.kind === "reference";

      if (visual && accountOnly) {
        throw toolError(
          "BAD_REQUEST",
          "Visual and installation filters apply to gallery components.",
          "Remove those filters to search account entries.",
        );
      }

      const entries = visual
        ? []
        : await (input.mineOnly === true ? ownSearchable : accountEntries)(viewer, input.kind);

      const account =
        input.mineOnly === true && viewer !== null
          ? ownAccount(await getAccount(viewer))
          : undefined;

      const indexed = accountOnly
        ? null
        : await agentSearch({ ...input, offset: 0 }, payer).catch(invalidSearch);

      const found = indexed
        ? mergeSearch(indexed.results.map(galleryEntry), entries, input)
        : searchEntries([...(await staticGallery(visual || accountOnly)), ...entries], input);

      found.total += (indexed?.results[0]?.total ?? 0) - (indexed?.results.length ?? 0);

      after(async () => {
        await track("mcp_search", {
          kind: input.kind ?? "",
          hasImage: Boolean(input.image),
          results: found.results.length,
          signedIn: viewer !== null,
          tags: input.tags?.join(",") ?? "",
        });
      });

      return {
        ...found,
        account,
        guidance: searchGuidance(found.total, viewer, input.kind),
        signedIn: viewer !== null,
      };
    }),
});
