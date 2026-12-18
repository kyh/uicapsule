import { normalizeTag } from "@repo/contract/reference/reference-schema";

import type { LinkResult, Session, Tag } from "../messages.ts";
import type { PostTarget } from "./sites.ts";

/** One opening of "Save to": work started for an earlier one carries an earlier run and is dropped. */
export type Run = symbol;

/** A row of "Save to": save with tags the service picks, under a tag, or under a new tag. */
export type SaveOption =
  | { readonly kind: "auto" }
  | { readonly kind: "tag"; readonly tag: Tag }
  | { readonly kind: "create"; readonly name: string };

/**
 * "Save to" as a state machine: closed, or open to pick where the post goes. Picking closes it;
 * the save then shows in a toast of its own.
 */
export type PostsState =
  | { readonly kind: "closed" }
  | {
      readonly active: number;
      readonly kind: "picking";
      readonly query: string;
      readonly run: Run;
      readonly session: Session | null;
      readonly tags: Tag[] | null;
      readonly target: PostTarget;
    };

export type PostsEvent =
  | { readonly type: "open"; readonly run: Run; readonly target: PostTarget }
  | { readonly type: "session"; readonly run: Run; readonly session: Session }
  | { readonly type: "tags"; readonly run: Run; readonly tags: Tag[] }
  | { readonly type: "query"; readonly query: string }
  | { readonly type: "move"; readonly by: number }
  | { readonly type: "point"; readonly index: number }
  | { readonly type: "close" };

export const initialPosts = { kind: "closed" } satisfies PostsState;

/**
 * The rows "Save to" shows for what was typed: with nothing typed, "Auto tags" and every tag; else
 * the tags whose name has it, and a row to make it a new tag when none is named that.
 */
export const saveOptions = (tags: readonly Tag[], query: string) => {
  const typed = normalizeTag(query);

  if (typed === "") {
    return [
      { kind: "auto" } as const,
      ...tags.map((tag) => ({ kind: "tag", tag }) as const),
    ] satisfies SaveOption[];
  }

  const matching = tags.flatMap((tag) =>
    tag.name.includes(typed) ? [{ kind: "tag", tag } as const] : [],
  );

  return tags.some((tag) => tag.name === typed)
    ? matching
    : ([...matching, { kind: "create", name: typed }] satisfies SaveOption[]);
};

/** The tag a row saves under, or null for "Auto tags". */
export const optionTag = (option: SaveOption) => {
  if (option.kind === "auto") {
    return null;
  }

  return option.kind === "tag" ? option.tag.name : option.name;
};

const wrap = (index: number, length: number) => (length === 0 ? 0 : (index + length) % length);

type Picking = Extract<PostsState, { kind: "picking" }>;

type PickingEvent = Extract<PostsEvent, { type: "move" | "point" | "query" | "session" | "tags" }>;

const PICKING_EVENTS = new Set<PostsEvent["type"]>(["move", "point", "query", "session", "tags"]);

const isPickingEvent = (event: PostsEvent): event is PickingEvent => PICKING_EVENTS.has(event.type);

const pickingChanges = (state: Picking, event: PickingEvent) => {
  switch (event.type) {
    case "session": {
      return state.run === event.run ? { session: event.session } : {};
    }

    case "tags": {
      return state.run === event.run ? { tags: event.tags } : {};
    }

    case "query": {
      return { active: 0, query: event.query };
    }

    case "move": {
      const count = saveOptions(state.tags ?? [], state.query).length;

      return { active: wrap(state.active + event.by, count) };
    }

    case "point": {
      return { active: event.index };
    }

    default: {
      return {};
    }
  }
};

type Saved = Extract<LinkResult, { ok: true }>["outcome"];

/** The toast's title once a save comes back: where it went, or that it was there already. */
export const savedTitle = (tag: string | null, outcome: Saved) => {
  if (tag === null) {
    return outcome === "saved" ? "Saved" : "Already saved";
  }

  if (outcome === "saved") {
    return `Saved to ${tag}`;
  }

  return outcome === "added" ? `Added to ${tag}` : `Already in ${tag}`;
};

/**
 * - `open`: the button or the toolbar icon opens "Save to" for a post, dropping any earlier one.
 * - `session`, `tags`, `query`, `move`, `point`: "Save to" learning who saves and their tags, and
 *   the rows typed for and moved through.
 * - `close`: a row picked, Escape or a click away.
 */
export const postsReducer = (state: PostsState, event: PostsEvent) => {
  if (isPickingEvent(event)) {
    return state.kind === "picking" ? { ...state, ...pickingChanges(state, event) } : state;
  }

  switch (event.type) {
    case "open": {
      return {
        active: 0,
        kind: "picking",
        query: "",
        run: event.run,
        session: null,
        tags: null,
        target: event.target,
      } satisfies PostsState;
    }

    case "close": {
      return initialPosts;
    }

    default: {
      return state;
    }
  }
};
