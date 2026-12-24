import type { Encoded, Session } from "../messages.ts";
import type { FieldErrors, Fields, VideoChip } from "./save-dialog.tsx";
import type { Picked } from "./save-flow.ts";

/** One capture's identity: work started for an earlier capture carries an earlier run and is dropped. */
export type Run = symbol;

interface Filing {
  readonly busy: string | null;
  readonly errors: FieldErrors;
  readonly initial: Fields;
  readonly links: string[];
  readonly picked: Picked;
  readonly problem: string | null;
  readonly session: Session | null;
  readonly shot: Encoded;
  readonly url: string;
  readonly video: Encoded | null;
  readonly videoChip: VideoChip;
}

/**
 * The overlay's mode: picking on the page, taking the screenshot (the bar's chrome hidden), the
 * save dialog over it, or saved and waiting for the toast to leave.
 */
export type OverlayState =
  | { readonly kind: "editing" }
  | { readonly kind: "capturing"; readonly page: boolean; readonly run: Run }
  | ({ readonly kind: "dialog"; readonly run: Run } & Filing)
  | { readonly kind: "done"; readonly run: Run };

type FilingEvent =
  | { readonly type: "session"; readonly run: Run; readonly session: Session }
  | { readonly type: "video-progress"; readonly chip: VideoChip; readonly run: Run }
  | {
      readonly type: "video-done";
      readonly links: string[];
      readonly run: Run;
      readonly video: Encoded | null;
    }
  | { readonly type: "saving"; readonly run: Run }
  | { readonly type: "invalid"; readonly errors: FieldErrors; readonly run: Run }
  | { readonly type: "save-failed"; readonly problem: string; readonly run: Run };

export type OverlayEvent =
  | { readonly type: "capture"; readonly page: boolean; readonly run: Run }
  | { readonly type: "capture-failed"; readonly run: Run }
  | {
      readonly type: "captured";
      readonly initial: Fields;
      readonly picked: Picked;
      readonly run: Run;
      readonly shot: Encoded;
      readonly url: string;
    }
  | FilingEvent
  | { readonly type: "saved"; readonly run: Run }
  | { readonly type: "cancel" };

export const initialOverlay = { kind: "editing" } satisfies OverlayState;

/**
 * Whether the overlay is waiting on this capture's toast, so the toast leaving may close it. A save
 * finishes even after its dialog was cancelled, and its toast then leaves over whatever came next.
 */
export const isDoneWith = (state: OverlayState, run: Run) =>
  state.kind === "done" && state.run === run;

const FILING_EVENTS = new Set<OverlayEvent["type"]>([
  "invalid",
  "save-failed",
  "saving",
  "session",
  "video-done",
  "video-progress",
]);

const isFilingEvent = (event: OverlayEvent): event is FilingEvent => FILING_EVENTS.has(event.type);

const filingChanges = (event: FilingEvent) => {
  switch (event.type) {
    case "session": {
      return { session: event.session } satisfies Partial<Filing>;
    }

    case "video-progress": {
      return {
        busy: event.chip?.state === "working" ? "Attaching video…" : null,
        videoChip: event.chip,
      } satisfies Partial<Filing>;
    }

    case "video-done": {
      return { busy: null, links: event.links, video: event.video } satisfies Partial<Filing>;
    }

    case "saving": {
      return { busy: "Saving…", problem: null } satisfies Partial<Filing>;
    }

    case "invalid": {
      return { busy: null, errors: event.errors } satisfies Partial<Filing>;
    }

    case "save-failed": {
      return { busy: null, errors: {}, problem: event.problem } satisfies Partial<Filing>;
    }

    default: {
      return {} satisfies Partial<Filing>;
    }
  }
};

/**
 * - `capture`: Save on the bar, from picking only.
 * - `capture-failed` / `captured`: the screenshot came back, for the capture still running.
 * - `session`, `video-*`, `saving`, `invalid`, `save-failed`: the open dialog's progress.
 * - `saved`: the dialog's capture was saved; the overlay waits for its toast.
 * - `cancel`: the close button, Escape or a click outside returns to the page; later results are dropped.
 */
export const reduceOverlay = (state: OverlayState, event: OverlayEvent) => {
  if (isFilingEvent(event)) {
    return state.kind === "dialog" && state.run === event.run
      ? { ...state, ...filingChanges(event) }
      : state;
  }

  switch (event.type) {
    case "capture": {
      return state.kind === "editing"
        ? ({ kind: "capturing", page: event.page, run: event.run } satisfies OverlayState)
        : state;
    }

    case "capture-failed": {
      return state.kind === "capturing" && state.run === event.run ? initialOverlay : state;
    }

    case "captured": {
      return state.kind === "capturing" && state.run === event.run
        ? ({
            busy: null,
            errors: {},
            initial: event.initial,
            kind: "dialog",
            links: [],
            picked: event.picked,
            problem: null,
            run: event.run,
            session: null,
            shot: event.shot,
            url: event.url,
            video: null,
            videoChip: null,
          } satisfies OverlayState)
        : state;
    }

    case "saved": {
      return state.kind === "dialog" && state.run === event.run
        ? ({ kind: "done", run: event.run } satisfies OverlayState)
        : state;
    }

    case "cancel": {
      return state.kind === "dialog" || state.kind === "capturing" ? initialOverlay : state;
    }

    default: {
      return state;
    }
  }
};
