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

interface Opened {
  readonly run: Run;
  readonly target: PostTarget;
}

interface Picked extends Opened {
  /** The tag it was saved under, or null for tags the service picks. */
  readonly tag: string | null;
}

/**
 * "Save to" as a state machine: closed; open to pick where the post goes; saving it there; then
 * saved, or failed with why. The panel sits in one place, top right, through all of them.
 */
export type PostsState =
  | { readonly kind: "closed" }
  | (Opened & {
      readonly active: number;
      readonly kind: "picking";
      readonly query: string;
      readonly session: Session | null;
      readonly tags: Tag[] | null;
    })
  | (Picked & { readonly kind: "saving" })
  | (Picked & { readonly kind: "saved"; readonly result: Extract<LinkResult, { ok: true }> })
  | (Picked & { readonly kind: "failed"; readonly reason: string; readonly signedOut: boolean });

export type PostsEvent =
  | { readonly type: "open"; readonly run: Run; readonly target: PostTarget }
  | { readonly type: "session"; readonly run: Run; readonly session: Session }
  | { readonly type: "tags"; readonly run: Run; readonly tags: Tag[] }
  | { readonly type: "query"; readonly query: string }
  | { readonly type: "move"; readonly by: number }
  | { readonly type: "point"; readonly index: number }
  | { readonly type: "pick"; readonly tag: string | null }
  | { readonly type: "result"; readonly result: LinkResult; readonly run: Run }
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

const settled = (state: Extract<PostsState, { kind: "saving" }>, result: LinkResult) =>
  result.ok
    ? ({ ...state, kind: "saved", result } satisfies PostsState)
    : ({
        ...state,
        kind: "failed",
        reason: result.reason,
        signedOut: result.signedOut,
      } satisfies PostsState);

/**
 * - `open`: the button or the toolbar icon opens "Save to" for a post, dropping any earlier one.
 * - `session`, `tags`, `query`, `move`, `point`: "Save to" learning who saves and their tags, and
 *   the rows typed for and moved through.
 * - `pick`: a row picked (or a failed save tried again) saves the post there.
 * - `result`: the save came back, for the opening still showing.
 * - `close`: Escape, a click away or the saved card leaving.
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

    case "pick": {
      return state.kind === "picking" || state.kind === "failed"
        ? ({
            kind: "saving",
            run: state.run,
            tag: event.tag,
            target: state.target,
          } satisfies PostsState)
        : state;
    }

    case "result": {
      return state.kind === "saving" && state.run === event.run
        ? settled(state, event.result)
        : state;
    }

    case "close": {
      return initialPosts;
    }

    default: {
      return state;
    }
  }
};
