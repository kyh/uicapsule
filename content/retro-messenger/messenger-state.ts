import type { ReactNode, Reducer } from "react";

import type { EmoticonCode } from "./emoticons";

export type Presence = "online" | "busy" | "away" | "phone" | "offline";

export const PRESENCES: readonly { value: Presence; label: string }[] = [
  { label: "Online", value: "online" },
  { label: "Busy", value: "busy" },
  { label: "Be right back", value: "away" },
  { label: "On the phone", value: "phone" },
  { label: "Appear offline", value: "offline" },
];

export type MessageFont = "classic" | "comic" | "typewriter";

export interface ChatLine {
  from: "me" | "them";
  text: string;
}

export interface Contact {
  id: string;
  /** Screen name shown in the list and above each message. */
  name: string;
  status: Presence;
  /** Personal message under the name. */
  note?: string;
  /** Display picture: any image or drawing that fills a square. */
  picture: ReactNode;
  font?: MessageFont;
  /** Color of the contact's messages. */
  color?: string;
  /** Canned answers, sent in turn. */
  replies?: readonly string[];
  /** Why the contact turns down a call. */
  excuse?: string;
  /** Messages already in the window. */
  history?: readonly ChatLine[];
}

interface TextMessage extends ChatLine {
  id: number;
  kind: "text";
}

interface NoticeMessage {
  id: number;
  kind: "notice";
  text: string;
  tone: "info" | "nudge";
}

export type Message = TextMessage | NoticeMessage;

type NewMessage = Omit<TextMessage, "id"> | Omit<NoticeMessage, "id">;

export interface Thread {
  messages: readonly Message[];
  draft: string;
  draftBy: "user" | "demo";
  typing: boolean;
  shakes: number;
  wink: { id: number; code: EmoticonCode } | null;
  receivedAt: number | null;
}

export interface Point {
  x: number;
  y: number;
}

export interface Frame {
  id: string;
  position: Point | null;
  mode: "normal" | "minimized" | "maximized";
  alert: boolean;
}

export const BUDDY_LIST = "buddy-list";

const MESSAGE_LIMIT = 60;

export interface MessengerState {
  serial: number;
  status: Presence;
  added: readonly Contact[];
  blocked: readonly string[];
  frames: readonly Frame[];
  stack: readonly string[];
  threads: Readonly<Record<string, Thread>>;
}

export type MessengerAction =
  | { type: "focus" | "open" | "close" | "minimize" | "maximize"; id: string }
  | { type: "move"; id: string; position: Point }
  | { type: "tile" }
  | { type: "status"; status: Presence }
  | { type: "block"; id: string; blocked: boolean }
  | { type: "add"; contact: Contact }
  | { type: "draft"; id: string; text: string; by: Thread["draftBy"] }
  | { type: "typing"; id: string; typing: boolean }
  | { type: "post"; id: string; message: NewMessage; at?: number; shake?: boolean }
  | { type: "wink"; id: string; code: EmoticonCode }
  | { type: "clear"; id: string };

const EMPTY_THREAD: Thread = {
  draft: "",
  draftBy: "user",
  messages: [],
  receivedAt: null,
  shakes: 0,
  typing: false,
  wink: null,
};

export const threadOf = (state: MessengerState, id: string) => state.threads[id] ?? EMPTY_THREAD;

const newFrame = (id: string) =>
  ({ alert: false, id, mode: "normal", position: null }) satisfies Frame;

export const createMessenger = ({
  contacts,
  openContact,
  startedAt,
  status,
}: {
  contacts: readonly Contact[];
  openContact: string | undefined;
  startedAt: number;
  status: Presence;
}) => {
  const ids = [
    BUDDY_LIST,
    ...contacts
      .map((contact) => contact.id)
      .filter((id) => id === (openContact ?? contacts[0]?.id)),
  ];

  const state: MessengerState = {
    added: [],
    blocked: [],
    frames: ids.map(newFrame),
    serial: 1000,
    stack: ids,
    status,
    threads: Object.fromEntries(
      contacts.map(({ id, history = [] }) => [
        id,
        {
          ...EMPTY_THREAD,
          messages: history.map(
            (line, index) => ({ ...line, id: index, kind: "text" }) satisfies Message,
          ),
          receivedAt: history.some((line) => line.from === "them") ? startedAt : null,
        },
      ]),
    ),
  };

  return state;
};

const patchFrame = (state: MessengerState, id: string, patch: Partial<Frame>) => ({
  ...state,
  frames: state.frames.map((frame) => (frame.id === id ? { ...frame, ...patch } : frame)),
});

const patchThread = (state: MessengerState, id: string, patch: Partial<Thread>) => ({
  ...state,
  threads: { ...state.threads, [id]: { ...threadOf(state, id), ...patch } },
});

const raise = (state: MessengerState, id: string) => ({
  ...patchFrame(state, id, { alert: false }),
  stack: [...state.stack.filter((other) => other !== id), id],
});

const lower = (state: MessengerState, id: string) => ({
  ...state,
  stack: [id, ...state.stack.filter((other) => other !== id)],
});

const post = (
  state: MessengerState,
  { id, message, at, shake = false }: Extract<MessengerAction, { type: "post" }>,
) => {
  const thread = threadOf(state, id);
  const serial = state.serial + 1;

  const next = patchThread({ ...state, serial }, id, {
    messages: [...thread.messages, { ...message, id: serial }].slice(-MESSAGE_LIMIT),
    receivedAt: at ?? thread.receivedAt,
    shakes: thread.shakes + (shake ? 1 : 0),
  });

  return at === undefined || state.stack.at(-1) === id
    ? next
    : patchFrame(next, id, { alert: true });
};

const open = (state: MessengerState, id: string) =>
  state.frames.some((frame) => frame.id === id)
    ? raise(
        state.frames.some((frame) => frame.id === id && frame.mode === "minimized")
          ? patchFrame(state, id, { mode: "normal" })
          : state,
        id,
      )
    : { ...state, frames: [...state.frames, newFrame(id)], stack: [...state.stack, id] };

export const reduceMessenger: Reducer<MessengerState, MessengerAction> = (state, action) => {
  switch (action.type) {
    case "focus": {
      return state.stack.at(-1) === action.id ? state : raise(state, action.id);
    }

    case "open": {
      return open(state, action.id);
    }

    case "close": {
      return {
        ...state,
        frames: state.frames.filter((frame) => frame.id !== action.id),
        stack: state.stack.filter((id) => id !== action.id),
      };
    }

    case "minimize": {
      return lower(patchFrame(state, action.id, { mode: "minimized" }), action.id);
    }

    case "maximize": {
      const mode =
        state.frames.find((frame) => frame.id === action.id)?.mode === "normal"
          ? "maximized"
          : "normal";

      return raise(patchFrame(state, action.id, { mode }), action.id);
    }

    case "move": {
      return patchFrame(state, action.id, { position: action.position });
    }

    case "tile": {
      return {
        ...state,
        frames: state.frames.map((frame) => ({ ...frame, mode: "normal", position: null })),
      };
    }

    case "status": {
      return { ...state, status: action.status };
    }

    case "block": {
      const rest = state.blocked.filter((id) => id !== action.id);

      return { ...state, blocked: action.blocked ? [...rest, action.id] : rest };
    }

    case "add": {
      return { ...state, added: [...state.added, action.contact] };
    }

    case "draft": {
      return patchThread(state, action.id, { draft: action.text, draftBy: action.by });
    }

    case "typing": {
      return patchThread(state, action.id, { typing: action.typing });
    }

    case "post": {
      return post(state, action);
    }

    case "wink": {
      const serial = state.serial + 1;

      return patchThread({ ...state, serial }, action.id, {
        wink: { code: action.code, id: serial },
      });
    }

    case "clear": {
      return patchThread(state, action.id, { messages: [], wink: null });
    }

    default: {
      return state;
    }
  }
};
