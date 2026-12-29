import type { AnnotationKind } from "./severity";

export interface AnnotationReply {
  id: string;
  author: string;
  text: string;
}

export interface NoteState {
  open: boolean;
  expanded: boolean;
  resolved: boolean;
  settling: boolean;
  kind: AnnotationKind;
  draft: string;
  replies: readonly AnnotationReply[];
  sent: number;
}

export type NoteAction =
  | { type: "open" }
  | { type: "close" }
  | { type: "folded" }
  | { type: "expand"; expanded: boolean }
  | { type: "kind"; kind: AnnotationKind }
  | { type: "draft"; draft: string }
  | { type: "send"; author: string }
  | { type: "resolve" }
  | { type: "reopen" };

export const noteReducer = (state: NoteState, action: NoteAction) => {
  switch (action.type) {
    case "open": {
      return { ...state, open: true } satisfies NoteState;
    }

    case "close": {
      return { ...state, open: false, settling: false } satisfies NoteState;
    }

    case "folded": {
      return { ...state, expanded: false } satisfies NoteState;
    }

    case "expand": {
      return { ...state, expanded: action.expanded } satisfies NoteState;
    }

    case "kind": {
      return { ...state, kind: action.kind } satisfies NoteState;
    }

    case "draft": {
      return { ...state, draft: action.draft } satisfies NoteState;
    }

    case "send": {
      const text = state.draft.trim();

      if (text === "") {
        return state;
      }

      const reply: AnnotationReply = { author: action.author, id: `sent-${state.sent}`, text };

      return {
        ...state,
        draft: "",
        expanded: true,
        replies: [...state.replies, reply],
        sent: state.sent + 1,
      } satisfies NoteState;
    }

    case "resolve": {
      return { ...state, resolved: true, settling: true } satisfies NoteState;
    }

    case "reopen": {
      return { ...state, resolved: false, settling: false } satisfies NoteState;
    }

    default: {
      return state;
    }
  }
};
