import { mcp } from "@orpc/mcp";
import { referenceSlug } from "@repo/contract/reference/reference-schema";
import { os } from "@orpc/server";
import { getReference, listReferences } from "@repo/service/reference/reference-service";
import { visibleComponent, visibleComponents } from "@repo/service/component/component-showcase";
import type { Publisher } from "@repo/service/component/component-publish";
import { track } from "@vercel/analytics/server";
import { after } from "next/server";
import { z } from "zod";

import { reads } from "#/lib/agent/mcp-annotations.ts";
import { galleryToolMeta } from "#/lib/agent/mcp-app.ts";
import {
  componentDetail,
  galleryEntry,
  parseEntryId,
  publishedEntry,
  publishedId,
  referenceEntry,
  searchEntries,
} from "#/lib/agent/mcp-catalog.ts";
import type { SearchQuery } from "#/lib/agent/mcp-catalog.ts";
import { toolError } from "#/lib/agent/mcp-guidance.ts";
import { assetUrl } from "#/lib/assets.ts";
import { contentElements, contentStyles } from "#/lib/content/content-categories.ts";
import { getAllContent, getShadcnRegistryItem } from "#/lib/content/content-data.ts";
import { siteConfig } from "#/lib/site-config.ts";

const slugList = (filters: { slug: string }[]) => filters.map((filter) => filter.slug).join(", ");

const SEARCH_MAX = 100;

const readCatalog = (title: string) => ({ annotations: { ...reads, title }, title });

const NOT_FOUND_ADVICE =
  "Call search with what it does or looks like, then call get with an id it returns.";

const publishedFor = async (viewer: Publisher | null) => {
  try {
    const components = await visibleComponents(viewer?.id ?? null);

    return components.map(publishedEntry);
  } catch (error) {
    console.error("[mcp] published components unavailable", error);

    return [];
  }
};

const searchable = async (viewer: Publisher | null, kind: SearchQuery["kind"]) => {
  const [gallery, published, references] = await Promise.all([
    kind === "reference" ? [] : getAllContent().then((all) => all.map(galleryEntry)),
    kind === "reference" ? [] : publishedFor(viewer),
    kind === "component" || viewer === null
      ? []
      : listReferences(viewer).then((all) => all.map(referenceEntry)),
  ]);

  return [...gallery, ...published, ...references];
};

const searchGuidance = (found: number, viewer: Publisher | null, kind: SearchQuery["kind"]) => {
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

const publishedDetail = async (handle: string, slug: string, viewer: Publisher | null) => {
  const component = await visibleComponent(handle, slug, viewer?.id ?? null);

  if (!component) {
    throw toolError(
      "NOT_FOUND",
      `Nothing found for ${publishedId(handle, slug)}`,
      NOT_FOUND_ADVICE,
    );
  }

  return {
    ...publishedEntry(component),
    files: component.source.map((file) => ({ path: file.path, url: assetUrl(file.key) })),
    guidance:
      "Read each file from its url and write it at the same path; it has no install command.",
    previewUrl: component.previewUrl,
  };
};

const referenceDetail = async (id: string, viewer: Publisher | null) => {
  if (viewer === null) {
    throw toolError(
      "UNAUTHORIZED",
      "References are private: sign in to read this one.",
      "Ask the person to sign in or reconnect this server, then call get again.",
    );
  }

  const reference = await getReference(viewer, id);

  return {
    ...reference,
    guidance:
      reference.build?.status === "built"
        ? "Already built: its component is named in build. Build it again only if the person asks."
        : "Not built yet. To build it: look at every file and the element spec, build it as a component, then publish it with the publishing tools, passing this id to publish_component.",
    id: referenceSlug(reference.id),
    kind: "reference" as const,
    url: referenceEntry(reference).url,
  };
};

/**
 * The read side, one tool per action across components and references: `search` and `get`. Both
 * answer anyone; signed in (`viewer`), they also reach the viewer's own references and private
 * components, and nobody else's.
 */
export const catalogTools = (viewer: Publisher | null) => ({
  get: os
    .meta(
      mcp.tool({
        ...readCatalog("Get"),
        description: `Get one result of search by its id. A gallery component comes with its install command, npm dependencies and the full source of every file it ships; a component an account published with the URL of each source file. A reference (signed in, the user's own) comes with its note, tags, who made the original, links, the page it came from with the element's selector, HTML and spec when an element was picked, its build status and its files: screenshots come back as images to look at, a video as a URL with the screenshot as its still.`,
      }),
    )
    .input(
      z.object({
        id: z
          .string()
          .min(1)
          .describe(
            'The id field of a search result, copied exactly: a gallery component\'s slug ("card-stack"), "@<username>/<slug>" for a published component, or a reference\'s "ref_" id.',
          ),
      }),
    )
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

  search: os
    .meta(
      mcp.tool({
        ...readCatalog("Search"),
        _meta: galleryToolMeta,
        description: `Search ${siteConfig.name} by what a component does or looks like: gallery components and components accounts published, and, signed in, the user's own references (components they saved and haven't built yet) and private components. Each result is tagged component or reference. An empty query lists everything, newest first. Hosts that render MCP Apps show the results as a browsable gallery.`,
      }),
    )
    .input(
      z.object({
        kind: z
          .enum(["component", "reference"])
          .optional()
          .describe(
            "Only components (built, installable or published) or only references (the user's saved ones; asks them to sign in). Omit it for both.",
          ),
        limit: z
          .number()
          .int()
          .min(1)
          .max(SEARCH_MAX)
          .default(20)
          .describe(`Most results to return, from 1 to ${SEARCH_MAX}. Defaults to 20.`),
        query: z
          .string()
          .trim()
          .max(200)
          .optional()
          .describe(
            'Free text describing what it does or looks like, e.g. "rotary dial" or "ios volume slider". Each word is matched against names, ids, tags, authors, sites and descriptions, and results rank by how many words match; one matching none is left out. Omit it to list newest first.',
          ),
        tags: z
          .array(z.string().trim().toLowerCase().min(1).max(40))
          .max(10)
          .optional()
          .describe(
            `Only results that carry every one of these tags. Gallery kind tags: ${slugList(contentElements)}. Gallery style tags: ${slugList(contentStyles)}. References carry the user's own tags.`,
          ),
      }),
    )
    .handler(async ({ input }) => {
      const found = searchEntries(await searchable(viewer, input.kind), input);

      after(async () => {
        await track("mcp_search", {
          kind: input.kind ?? "",
          query: input.query?.slice(0, 100) ?? "",
          results: found.results.length,
          signedIn: viewer !== null,
          tags: input.tags?.join(",") ?? "",
        });
      });

      return {
        ...found,
        guidance: searchGuidance(found.total, viewer, input.kind),
        signedIn: viewer !== null,
      };
    }),
});
