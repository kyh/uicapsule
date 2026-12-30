import { referenceBuildState } from "@repo/contract/reference/build-status";
import { componentSlugSchema, handleSchema } from "@repo/contract/reference/component-schema";
import type {
  PublicReference,
  Reference,
  ReferenceFile,
} from "@repo/contract/reference/reference-contract";
import { searchableTags } from "@repo/contract/reference/shared-tags";
import type { Account } from "@repo/contract/user/user-contract";
import { referenceIdSchema, referenceSlug } from "@repo/contract/reference/reference-schema";
import { galleryResultSchema } from "@repo/mcp-app/gallery-schema";
import type {
  ComponentEntry,
  GalleryCover,
  GalleryEntry,
  GalleryResult,
  CaptureEntry,
} from "@repo/mcp-app/gallery-schema";
import { z } from "zod";

import { assetUrl, resolveCover } from "#/lib/assets.ts";
import { coverStillKey } from "#/lib/references/component-schema.ts";
import { siteConfig } from "#/lib/site-config.ts";

import { absoluteUrl } from "./markdown.ts";

import { forwardCommand, upstreamGuide, upstreamOf } from "#/lib/references/upstream.ts";

import type { ComponentSummary } from "#/lib/references/component-schema.ts";

const installCommand = (component: ComponentSummary) => {
  if (component.type === "remote") {
    return null;
  }

  return component.upstream
    ? forwardCommand(component.slug, component.upstream.item)
    : `npx shadcn@latest add ${siteConfig.url}/r/${component.slug}.json`;
};

/**
 * The most source `get_ui_details` inlines. Past it, the answer names the files and gives a command
 * that pulls them: Claude Code, for one, refuses a tool result over 25,000 tokens, and an answer
 * carries its source twice, as text and as structured content.
 */
export const INLINE_SOURCE_MAX_BYTES = 40_000;

/** The bytes a file's content takes, as the inline limit counts them. */
export const bytesOf = (content: string) => Buffer.byteLength(content);

const galleryCover = (key: string) => {
  const url = assetUrl(key);

  return resolveCover(key)?.type === "video"
    ? ({ poster: assetUrl(coverStillKey(key)), type: "video", url } satisfies GalleryCover)
    : ({ type: "image", url } satisfies GalleryCover);
};

/** A gallery component as `search_ui` lists it: its id is its slug, `addedAt` when it joined. */
export const galleryEntry = (component: ComponentSummary) =>
  ({
    addedAt: component.addedAt,
    by: null,
    cover: component.cover === undefined ? undefined : galleryCover(component.cover),
    description: component.description,
    id: component.slug,
    install: installCommand(component),
    kind: "component",
    name: component.name,
    sourceUrl:
      component.type === "remote" ? component.sourceUrl : (upstreamOf(component)?.url ?? null),
    tags: component.tags,
    url: absoluteUrl(`/ui/${component.slug}`),
    visibility: "public",
  }) satisfies ComponentEntry;

/** A component an account published, as its owner or anyone, when it is public, may find it. */
interface Published {
  description: string;
  handle: string;
  name: string;
  path: string;
  previewUrl: string;
  slug: string;
  tags: string[];
  updatedAt: Date;
  visibility: "private" | "public";
}

/** The id `get_ui_details` takes for a component an account published. */
export const publishedId = (handle: string, slug: string) => `@${handle}/${slug}`;

/**
 * A published component as `search_ui` lists it: a public one's url is its page, a private one's (only
 * its owner finds it) its keyed preview link, the one way to open it.
 */
export const publishedEntry = (component: Published) =>
  ({
    addedAt: component.updatedAt.toISOString(),
    by: component.handle,
    description: component.description,
    id: publishedId(component.handle, component.slug),
    install: null,
    kind: "component",
    name: component.name,
    sourceUrl: null,
    tags: searchableTags(component.tags),
    url: component.visibility === "public" ? absoluteUrl(component.path) : component.previewUrl,
    visibility: component.visibility,
  }) satisfies ComponentEntry;

const referenceCover = (files: ReferenceFile[]) => {
  const image = files.find((file) => file.contentType.startsWith("image/"));
  const video = files.find((file) => file.contentType.startsWith("video/"));

  if (video && image) {
    return { poster: image.url, type: "video", url: video.url } satisfies GalleryCover;
  }

  return image ? ({ type: "image", url: image.url } satisfies GalleryCover) : undefined;
};

const sharedReferenceFields = (reference: PublicReference | Reference) => ({
  addedAt: reference.createdAt.toISOString(),
  author: reference.author === null || reference.author.name === "" ? null : reference.author.name,
  cover: referenceCover(reference.files),
  description: reference.description || (reference.visualDescription ?? ""),
  id: referenceSlug(reference.id),
  kind: "capture" as const,
  name: reference.name,
  pageUrl: reference.source?.url ?? null,
  tags: searchableTags(reference.tags, reference.visualTags),
  url: absoluteUrl(`/ui/${referenceSlug(reference.id)}`),
});

/** One of the user's own references as `search_ui` lists it: `by` is null, since it is theirs. */
export const referenceEntry = (reference: Reference) =>
  ({
    ...sharedReferenceFields(reference),
    build: referenceBuildState(reference.builds),
    by: null,
    visibility: reference.visibility,
  }) satisfies CaptureEntry;

/** A reference another account made public, as `search_ui` lists it, with whose it is in `by`. */
export const publicReferenceEntry = (reference: PublicReference) =>
  ({
    ...sharedReferenceFields(reference),
    build: reference.builds.length > 0 ? "built" : "saved",
    by: reference.handle,
    visibility: "public",
  }) satisfies CaptureEntry;

type Entry = GalleryEntry & { addedAt: string };

/**
 * What `/settings` shows of the account, for an agent. The connected apps stay on the site: an app
 * acting for the account has no say over which apps may. So do the skill libraries: `skills/list`
 * already carries what they open.
 */
type OwnAccount = Omit<Account, "apps" | "skills">;

const ownAccountSchema = z.object({
  builds: z.object({
    left: z.number().int().nonnegative(),
    perMonth: z.number().int(),
    resetsAt: z.iso.datetime(),
  } satisfies Record<keyof Account["builds"], z.ZodType>),
  username: z.string().nullable(),
} satisfies Record<keyof OwnAccount, z.ZodType>);

/** The account as `search_ui` answers it with `mineOnly`: its username and UICapsule agent builds left. */
export const ownAccount = ({ builds, username }: OwnAccount) =>
  ({
    builds: { ...builds, resetsAt: builds.resetsAt.toISOString() },
    username,
  }) satisfies z.infer<typeof ownAccountSchema>;

/**
 * `search_ui`'s output: the gallery view's result, with the total matched, a hint for the model
 * and, for a `mineOnly` search, the account it searched.
 */
export const searchResultSchema = galleryResultSchema.extend({
  account: ownAccountSchema.optional(),
  guidance: z.string().optional(),
  signedIn: z.boolean(),
  total: z.number().int().nonnegative(),
});

/**
 * `get_ui_details`'s output: what every kind of result shares. Each kind carries more (a
 * component its files and install command, a capture its files and what was made from it), so it is open.
 */
export const uiDetailsSchema = z.looseObject({
  description: z.string(),
  id: z.string(),
  kind: z.enum(["component", "capture"]),
  name: z.string(),
  tags: z.array(z.string()),
  url: z.url(),
});

export interface SearchQuery {
  kind?: GalleryEntry["kind"];
  limit: number;
  query?: string;
  tags?: string[];
}

const hostOf = (url: string | null) => {
  if (url === null) {
    return "";
  }

  try {
    return new URL(url).hostname.replace(/^www\./u, "");
  } catch {
    return "";
  }
};

const fieldsOf = (entry: GalleryEntry) =>
  entry.kind === "capture"
    ? {
        by: `${entry.author ?? ""} ${entry.by ?? ""} ${hostOf(entry.pageUrl)}`,
        more: entry.pageUrl ?? "",
      }
    : { by: entry.by ?? "", more: "" };

const tokenScore = (entry: GalleryEntry, token: string) => {
  const { by, more } = fieldsOf(entry);

  if (entry.name.toLowerCase().includes(token) || entry.id.includes(token)) {
    return 3;
  }

  if (entry.tags.includes(token) || by.toLowerCase().includes(token)) {
    return 2;
  }

  return `${entry.description} ${more}`.toLowerCase().includes(token) ? 1 : 0;
};

const matches = (entry: Entry, { kind, tags = [] }: SearchQuery) =>
  (kind === undefined || entry.kind === kind) && tags.every((tag) => entry.tags.includes(tag));

const newestFirst = (a: Entry, b: Entry) => Date.parse(b.addedAt) - Date.parse(a.addedAt);

const tokensOf = (query = "") => query.toLowerCase().split(/\s+/u).filter(Boolean);

const rankEntries = (entries: Entry[], search: SearchQuery) => {
  const tokens = tokensOf(search.query);
  const kept = entries.filter((entry) => matches(entry, search)).toSorted(newestFirst);

  if (tokens.length === 0) {
    return kept;
  }

  return kept
    .flatMap((entry) => {
      const score = tokens.reduce((sum, token) => sum + tokenScore(entry, token), 0);

      return score > 0 ? [{ entry, score }] : [];
    })
    .toSorted((a, b) => b.score - a.score)
    .map(({ entry }) => entry);
};

/**
 * Tokens are OR'd and summed rather than AND'd: an agent's query is a description of intent
 * ("rotary dial knob"), and one missing synonym should rank a result lower, not drop it. With no
 * query, or between equal scores, results are newest first across every kind.
 */
export const searchEntries = (entries: Entry[], search: SearchQuery) => {
  const ranked = rankEntries(entries, search);

  return { results: ranked.slice(0, search.limit), total: ranked.length } satisfies GalleryResult;
};

const mergeNewestFirst = (left: Entry[], right: Entry[]) => {
  const merged: Entry[] = [];
  const rest = { left: [...left], right: [...right] };

  while (rest.left.length > 0 || rest.right.length > 0) {
    const [a] = rest.left;
    const [b] = rest.right;
    const takeLeft = b === undefined || (a !== undefined && newestFirst(a, b) <= 0);
    const next = (takeLeft ? rest.left : rest.right).shift();

    if (next !== undefined) {
      merged.push(next);
    }
  }

  return merged;
};

/**
 * Lists the featured components, as the index orders them, and account entries together, newest first,
 * for a search with no words, image or colors to rank by. A search with any is ranked by the index,
 * over every kind at once.
 */
export const listNewest = (
  featured: Entry[],
  account: Entry[],
  search: Omit<SearchQuery, "query">,
) => {
  const merged = mergeNewestFirst(
    account.filter((entry) => matches(entry, search)).toSorted(newestFirst),
    featured,
  );

  return { results: merged.slice(0, search.limit), total: merged.length } satisfies GalleryResult;
};

export const serverInstructions = [
  `${siteConfig.name} gives you an eye for design. Its skills help you make better UI decisions and turn out tasteful work, in any project: motion, gestures, accessibility, typography, color, layout, copy, interface review and React performance and composition; list them with skills/list and load the one that fits the task before you build. Its references are what you look at and build from: a reference can be a screenshot, a video or a full working component. The components are React, hand-picked by ${siteConfig.name} or by the user, and install into a project. Signed in, you also get the user's own references: the interfaces and motion they saved as their taste.`,
  "Everything search_ui finds is a reference: a working component with its source, or a capture, a screenshot, video or link someone saved and nobody has built yet. It covers the gallery, what accounts made public and, signed in, the user's own private references. Pass kind to keep to component or capture. Open a component's url to watch it move before choosing; then get_ui_details with its id for all its metadata, its source, or the command that pulls it, and its dependencies. A capture's details bring its screenshots as images to look at, and its videos as sheets of timed frames, so you can read the motion without playing them.",
  "Where the client renders MCP Apps, search_ui also shows its results as a gallery the user can browse; when they pick one there, you receive a message asking you to install the component, or build the capture, with get_ui_details.",
  "Installable components come with a shadcn command that writes the files into the project; prefer running it over copying source by hand. It needs no components.json. When a component's source is large, get_ui_details lists its files without their content and gives that command: run it, then read the files on disk. A library we only showcase installs one item at a time, through our command, from its author; follow its guidance. A component an account published has no install command: write its files at the same paths, or run the command its guidance gives.",
  "Components need React 19 and Tailwind CSS v4; if one renders unstyled, add an @source line for its folder to the stylesheet that imports Tailwind.",
  "Adapt a component's props, content and colours, not its timing, springs or gestures: the motion is what was curated.",
  "When this server itself is broken in a way only a change to its code can fix (a tool that keeps failing, answers wrongly, or does not do what its description says), call report_issue once and carry on. It files a public GitHub issue, so keep the user's private details out of it.",
].join(" ");

export interface RegistryFiles {
  dependencies: string[];
  devDependencies: string[];
  files: { content: string; path: string; target: string }[];
}

const galleryMetadata = (component: ComponentSummary) => ({
  authors: component.authors ?? [],
  category: component.category ?? null,
  featured: component.featured ?? false,
  inspiredBy: component.inspiredBy ?? [],
  previewUrl:
    component.type === "remote"
      ? component.iframeUrl
      : absoluteUrl(`/preview-frame/${component.slug}`),
  requestedBy: component.requestedBy ?? null,
});

/**
 * Everything about one gallery component: its search entry, every metadata field and its source, or
 * the command that pulls the source when it is large or its author's to serve.
 */
export const componentDetail = (component: ComponentSummary, registry: RegistryFiles | null) => {
  const detail = { ...galleryEntry(component), ...galleryMetadata(component) };
  const upstream = upstreamOf(component);

  if (upstream) {
    return {
      ...detail,
      guidance: upstreamGuide(component.slug, upstream),
      registries: upstream.registries,
    };
  }

  if (!registry) {
    return detail;
  }

  const files = registry.files.map(({ content, path, target }) => ({
    bytes: bytesOf(content),
    content,
    path,
    target,
  }));

  const total = files.reduce((sum, file) => sum + file.bytes, 0);
  const large = total > INLINE_SOURCE_MAX_BYTES;

  return {
    ...detail,
    dependencies: registry.dependencies,
    devDependencies: registry.devDependencies,
    files: large ? files.map((file) => ({ ...file, content: null })) : files,
    guidance: large
      ? `Its source is ${Math.round(total / 1000)} KB, too large to send here, so every file's content is null. Pull it by running this in the project, which writes each file at its target and installs the dependencies: ${detail.install}. Then read the files there, uicapsule/${component.slug}/preview.tsx first: it is the demo.`
      : `Install it by running this in the project, rather than copying the files by hand: ${detail.install}`,
  };
};

const publishedIdPattern = /^@(?<handle>[^/]+)\/(?<slug>[^/]+)$/u;

/**
 * What a `get_ui_details` id names: a reference (`ref_` and 16 hex characters), a component
 * an account published (`@<username>/<slug>`), or else a gallery component by its slug.
 */
export const parseEntryId = (id: string) => {
  const reference = referenceIdSchema.safeParse(id);

  if (reference.success) {
    return { id: reference.data, kind: "capture" } as const;
  }

  const published = publishedIdPattern.exec(id)?.groups;
  const handle = handleSchema.safeParse(published?.handle);
  const slug = componentSlugSchema.safeParse(published?.slug);

  if (handle.success && slug.success) {
    return { handle: handle.data, kind: "published", slug: slug.data } as const;
  }

  return { kind: "gallery", slug: id } as const;
};
