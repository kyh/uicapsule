"use client";

import { useEffect, useMemo, useReducer, useRef, useState } from "react";
import type { ComponentProps, CSSProperties, ReactNode } from "react";
import { AnimatePresence } from "motion/react";
import { cn } from "cn";

import { AboutDialog } from "./about-dialog";
import { BuddyList } from "./buddy-list";
import { chrome, ChromeContext, MessengerMark, StatusDot, TEXT_BODY } from "./chrome";
import type { MenuEntry, MessengerTheme } from "./chrome";
import { Conversation } from "./conversation";
import type { MessageStyle } from "./conversation";
import { DEFAULT_CONTACTS } from "./default-contacts";
import { DisplayPicture } from "./display-pictures";
import type { EmoticonCode } from "./emoticons";
import {
  BUDDY_LIST,
  createMessenger,
  PRESENCES,
  reduceMessenger,
  threadOf,
} from "./messenger-state";
import type { Contact, Frame, Presence } from "./messenger-state";
import { MessengerWindow } from "./messenger-window";
import type { Box } from "./messenger-window";
import { useMessengerDemo } from "./use-messenger-demo";
import type { DemoOptions } from "./use-messenger-demo";

const FONT_SHEET = "https://fonts.googleapis.com/css2?family=Comic+Neue:wght@400;700&display=swap";

const LIST_SIZE = { height: 520, width: 280 };
const CHAT_SIZE = { height: 480, width: 420 };
const PAIR_WIDTH = 768;
const CHAT_LEFT = 348;
const CHAT_TOP = 24;
const TITLE_HEIGHT = 28;
const DOCK_WIDTH = 210;
const GRIP = 96;
const CASCADE = 26;
const NUDGE_COOLDOWN = 2500;
const OPENED_AT = new Date(2006, 10, 14, 21, 42);
const WINKS: readonly EmoticonCode[] = [":D", "<3", "(H)"];

const DATE = new Intl.DateTimeFormat("en-US", {
  day: "numeric",
  month: "numeric",
  year: "numeric",
});

const TIME = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" });

export interface Portrait {
  id: string;
  label: string;
  image: ReactNode;
}

const DEFAULT_PORTRAITS: readonly Portrait[] = [
  { id: "skater", image: <DisplayPicture name="skater" />, label: "Skater" },
  { id: "goldfish", image: <DisplayPicture name="goldfish" />, label: "Goldfish" },
  { id: "sunny", image: <DisplayPicture name="sunny" />, label: "Sunny" },
  { id: "guitar", image: <DisplayPicture name="guitar" />, label: "Guitar" },
];

interface Desktop {
  width: number;
  height: number;
}

const fitDesktop = ({ width, height }: Desktop, size: number) => {
  const tall = Math.max(0.78, (height - 24) / LIST_SIZE.height);
  const wide = (width - 32) / PAIR_WIDTH;
  const sideBySide = wide >= 0.86;

  return {
    scale: Math.min(size, tall, sideBySide ? wide : Math.max(0.86, width / 390)),
    sideBySide,
  };
};

const homeBox = (id: string, order: number, desktop: Desktop, size: number) => {
  const { scale, sideBySide } = fitDesktop(desktop, size);
  const natural = id === BUDDY_LIST ? LIST_SIZE : CHAT_SIZE;
  const width = Math.min(natural.width * scale, desktop.width - 16);
  const height = Math.min(natural.height * scale, desktop.height - 16);
  const cascade = Math.max(0, order - 1) * CASCADE * scale;

  const left = (desktop.width - PAIR_WIDTH * scale) / 2;
  const top = Math.max(8, (desktop.height - LIST_SIZE.height * scale) / 2);

  if (id === BUDDY_LIST) {
    return { height, width, x: sideBySide ? left : 8, y: sideBySide ? top : 12 } satisfies Box;
  }

  return {
    height,
    width,
    x: sideBySide
      ? left + CHAT_LEFT * scale - cascade
      : Math.max(0, desktop.width - width - 8 - cascade),
    y: sideBySide
      ? top + CHAT_TOP * scale + cascade
      : Math.max(8, desktop.height - height - 12 - cascade),
  } satisfies Box;
};

export interface RetroMessengerProps extends DemoOptions {
  /** Name in the title bar of the contact list. */
  appName?: string;
  screenName?: string;
  /** Line under the screen name while online. */
  personalNote?: string;
  /** Pictures the user can pick from; the first one is worn at sign-in. */
  portraits?: readonly Portrait[];
  contacts?: readonly Contact[];
  /** Id of the contact whose conversation is open at the start. */
  openContact?: string;
  defaultStatus?: Presence;
  onStatusChange?: (status: Presence) => void;
  onMessageSend?: (contactId: string, text: string) => void;
  /** Safety line on top of every conversation. */
  tip?: string;
  /** Ads at the bottom of the contact list; a click brings the next one. */
  banners?: readonly string[];
  /** Moment the messenger believes it is when it opens. */
  startedAt?: Date;
  theme?: MessengerTheme;
  /** Scale of both windows; they shrink on their own when the desktop is small. */
  size?: number;
  /** Display pictures beside the conversation. */
  showPictures?: boolean;
  /** How far a nudge throws the window, in pixels. */
  nudgeStrength?: number;
  /** Length of a nudge in seconds. */
  nudgeDuration?: number;
  /** Seconds a contact spends typing. */
  replyDelay?: number;
}

interface SpacingStyle extends CSSProperties {
  "--spacing": string;
}

export const RetroMessenger = ({
  appName = "Pingpop Messenger",
  screenName = "Sk8rKid_89",
  personalNote,
  portraits = DEFAULT_PORTRAITS,
  contacts = DEFAULT_CONTACTS,
  openContact,
  defaultStatus = "online",
  onStatusChange,
  onMessageSend,
  tip = "Never give out your password or credit card number in an instant message conversation.",
  banners,
  startedAt = OPENED_AT,
  theme,
  size = 1.2,
  showPictures = true,
  nudgeStrength,
  nudgeDuration = 0.8,
  replyDelay = 1.6,
  autoPlay,
  typingSpeed,
  demo,
  className,
  style,
  ...props
}: RetroMessengerProps & Omit<ComponentProps<"div">, keyof RetroMessengerProps | "children">) => {
  const [state, dispatch] = useReducer(
    reduceMessenger,
    { contacts, openContact, startedAt: startedAt.getTime(), status: defaultStatus },
    createMessenger,
  );

  const [desktop, setDesktop] = useState<Desktop | null>(null);

  const [messageStyle, setMessageStyle] = useState<MessageStyle>({
    color: "#000000",
    font: "classic",
  });

  const [view, setView] = useState({
    about: false,
    offline: true,
    pictures: true,
    portrait: portraits[0]?.id ?? "",
    unread: 2,
  });

  const root = useRef<HTMLDivElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const mountedAt = useRef(0);
  const lastNudge = useRef(0);
  const turns = useRef(new Map<string, number>());

  const everyone = [...contacts, ...state.added];
  const portrait = portraits.find((option) => option.id === view.portrait)?.image;
  const typingLead = Math.min(0.6, replyDelay / 2);

  useEffect(() => {
    const pending = timers.current;
    mountedAt.current = Date.now();

    return () => {
      for (const timer of pending.values()) {
        clearTimeout(timer);
      }

      pending.clear();
    };
  }, []);

  useEffect(() => {
    const element = root.current;

    if (!element) {
      return () => null;
    }

    const observer = new ResizeObserver(() => {
      setDesktop({ height: element.clientHeight, width: element.clientWidth });
    });

    observer.observe(element);

    return () => {
      observer.disconnect();
    };
  }, []);

  const later = (key: string, seconds: number, run: () => void) => {
    clearTimeout(timers.current.get(key));
    timers.current.set(key, setTimeout(run, seconds * 1000));
  };

  const now = () => startedAt.getTime() + (Date.now() - mountedAt.current);

  const notice = (id: string, text: string, tone: "info" | "nudge" = "info", shake = false) => {
    dispatch({ id, message: { kind: "notice", text, tone }, shake, type: "post" });
  };

  const receive = (contact: Contact, text: string) => {
    dispatch({ id: contact.id, type: "typing", typing: false });
    dispatch({
      at: now(),
      id: contact.id,
      message: { from: "them", kind: "text", text },
      type: "post",
    });
  };

  const receiveNudge = (contact: Contact) => {
    notice(contact.id, `${contact.name} has just sent you a Nudge!`, "nudge", true);
  };

  const respond = (contact: Contact, reply: string) => {
    later(`reply:${contact.id}`, typingLead, () => {
      dispatch({ id: contact.id, type: "typing", typing: true });
      later(`reply:${contact.id}`, replyDelay, () => {
        receive(contact, reply);
      });
    });
  };

  const changeStatus = (status: Presence) => {
    dispatch({ status, type: "status" });
    onStatusChange?.(status);
  };

  const send = (contact: Contact, text: string, reply?: string) => {
    const message = text.trim();

    if (message === "") {
      return;
    }

    dispatch({
      id: contact.id,
      message: { from: "me", kind: "text", text: message },
      type: "post",
    });
    dispatch({ by: "user", id: contact.id, text: "", type: "draft" });
    onMessageSend?.(contact.id, message);

    if (contact.status === "offline") {
      later(`reply:${contact.id}`, 0.5, () => {
        notice(
          contact.id,
          `${contact.name} is offline. Your message will be delivered at the next sign-in.`,
        );
      });

      return;
    }

    const { replies = [] } = contact;
    const turn = turns.current.get(contact.id) ?? 0;
    const answer = reply ?? replies[turn % Math.max(1, replies.length)];

    if (answer !== undefined) {
      if (reply === undefined) {
        turns.current.set(contact.id, turn + 1);
      }

      respond(contact, answer);
    }
  };

  const nudge = (contact: Contact) => {
    const at = Date.now();

    if (at - lastNudge.current < NUDGE_COOLDOWN) {
      notice(contact.id, "You may not send a Nudge that often.");

      return;
    }

    lastNudge.current = at;
    notice(contact.id, "You have just sent a Nudge!", "nudge", true);

    if (contact.status !== "offline") {
      later(`nudge:${contact.id}`, nudgeDuration + 0.9, () => {
        receiveNudge(contact);
      });
    }
  };

  const wink = (contact: Contact) => {
    const turn = turns.current.get("wink") ?? 0;
    turns.current.set("wink", turn + 1);
    dispatch({ code: WINKS[turn % WINKS.length] ?? ":D", id: contact.id, type: "wink" });
    notice(contact.id, "You have just sent a Wink!");
  };

  const invite = (contact: Contact, kind: "video" | "voice") => {
    notice(
      contact.id,
      `You have invited ${contact.name} to a ${kind} call. Waiting for an answer...`,
    );
    later(`invite:${contact.id}`, 2.4, () => {
      notice(
        contact.id,
        contact.status === "offline"
          ? `${contact.name} is offline and did not answer.`
          : `${contact.name} declined: "${contact.excuse ?? "not right now"}"`,
      );
    });
  };

  const play = (contact: Contact, game: "dice" | "coin") => {
    const throwOne = () =>
      game === "dice"
        ? `rolled a ${1 + Math.floor(Math.random() * 6)}`
        : `flipped a coin: ${Math.random() < 0.5 ? "heads" : "tails"}`;

    notice(contact.id, `${screenName} ${throwOne()}.`);

    if (contact.status !== "offline") {
      later(`game:${contact.id}`, 1.1, () => {
        notice(contact.id, `${contact.name} ${throwOne()}.`);
      });
    }
  };

  const demoContact = everyone.find((option) => option.id === openContact) ?? everyone[0];

  const { isRunning, yieldDemo } = useMessengerDemo({
    answerTime: typingLead + replyDelay,
    autoPlay,
    demo,
    blocked: state.blocked,
    contact: demoContact,
    onAnswered: (contact, line) => {
      if (line.nudge === true) {
        receiveNudge(contact);
      }

      if (line.wink !== undefined) {
        dispatch({ code: line.wink, id: contact.id, type: "wink" });
        notice(contact.id, `${contact.name} has just sent you a Wink!`);
      }
    },
    onOpen: (contact) => {
      dispatch({ id: contact.id, type: "open" });
    },
    onSend: (contact, line) => {
      send(contact, line.say, line.reply);

      if (line.status !== undefined) {
        changeStatus(line.status);
      }
    },
    onType: (contact, text) => {
      dispatch({ by: "demo", id: contact.id, text, type: "draft" });
    },
    threads: state.threads,
    typingSpeed,
  });

  const room = desktop ?? { height: 800, width: 1280 };
  const { scale } = fitDesktop(room, size);
  const spacing: SpacingStyle = useMemo(() => ({ "--spacing": `${4 * scale}px` }), [scale]);

  const settings = useMemo(
    () => ({ className: chrome({ theme }), style: spacing }),
    [spacing, theme],
  );

  const docked = state.frames.filter((frame) => frame.mode === "minimized");

  const placeFrame = (frame: Frame) => {
    const home = homeBox(frame.id, state.frames.indexOf(frame), room, size);
    const grip = GRIP * scale;
    const title = TITLE_HEIGHT * scale + 1;

    const bounds = {
      bottom: room.height - title,
      left: grip - home.width,
      right: room.width - grip,
      top: 0,
    };

    if (frame.mode === "maximized") {
      return { bounds, box: { ...room, x: 0, y: 0 } };
    }

    if (frame.mode === "minimized") {
      const width = Math.min(DOCK_WIDTH * scale, room.width / 2 - 6);

      return {
        bounds,
        box: {
          height: title,
          width,
          x: 4 + docked.indexOf(frame) * (width + 4),
          y: room.height - title - 4,
        },
      };
    }

    const spot = frame.position ?? home;

    return {
      bounds,
      box: {
        ...home,
        x: Math.min(bounds.right, Math.max(bounds.left, spot.x)),
        y: Math.min(bounds.bottom, Math.max(bounds.top, spot.y)),
      },
    };
  };

  const windowProps = (frame: Frame) => ({
    ...placeFrame(frame),
    active: state.stack.at(-1) === frame.id,
    alert: frame.alert,
    mode: frame.mode,
    nudgeDuration,
    nudgeStrength,
    onClose: () => {
      dispatch({ id: frame.id, type: frame.id === BUDDY_LIST ? "minimize" : "close" });
    },
    onFocusWindow: () => {
      dispatch({ id: frame.id, type: "focus" });
    },
    onMaximize: () => {
      dispatch({ id: frame.id, type: "maximize" });
    },
    onMinimize: () => {
      dispatch({ id: frame.id, type: frame.mode === "minimized" ? "open" : "minimize" });
    },
    onMove: (position: { x: number; y: number }) => {
      dispatch({ id: frame.id, position, type: "move" });
    },
    style: { zIndex: state.stack.indexOf(frame.id) + 1 },
  });

  const statusMenu: MenuEntry = {
    kind: "radio",
    label: "My status",
    onChange: (value) => {
      const next = PRESENCES.find((presence) => presence.value === value);

      if (next) {
        changeStatus(next.value);
      }
    },
    options: PRESENCES.map(({ label, value }) => ({
      icon: <StatusDot status={value} />,
      label,
      value,
    })),
    value: state.status,
  };

  const portraitMenu: MenuEntry = {
    kind: "radio",
    label: "Display picture",
    onChange: (value) => {
      setView((current) => ({ ...current, portrait: value }));
    },
    options: portraits.map((option) => ({
      icon: <span className="size-6 shrink-0 border border-[#a5b6ce]">{option.image}</span>,
      label: option.label,
      value: option.id,
    })),
    value: view.portrait,
  };

  const tileMenu: MenuEntry = {
    kind: "item",
    label: "Tile windows",
    onSelect: () => {
      dispatch({ type: "tile" });
    },
  };

  const helpMenu = {
    entries: [
      {
        kind: "item",
        label: `About ${appName}`,
        onSelect: () => {
          setView((current) => ({ ...current, about: true }));
        },
      },
    ],
    label: "Help",
  } satisfies { label: string; entries: MenuEntry[] };

  const listMenus = [
    {
      entries: [
        { entries: [statusMenu], kind: "submenu", label: "My status" },
        { kind: "separator", label: "file" },
        {
          kind: "item",
          label: "Minimize",
          onSelect: () => {
            dispatch({ id: BUDDY_LIST, type: "minimize" });
          },
        },
      ],
      label: "File",
    },
    {
      entries: [
        {
          checked: view.offline,
          kind: "check",
          label: "Show offline contacts",
          onChange: (checked) => {
            setView((current) => ({ ...current, offline: checked }));
          },
        },
      ],
      label: "Contacts",
    },
    {
      entries: [
        {
          entries: everyone.map((contact) => ({
            icon: <StatusDot status={contact.status} />,
            kind: "item",
            label: contact.name,
            onSelect: () => {
              dispatch({ id: contact.id, type: "open" });
            },
          })),
          kind: "submenu",
          label: "Send an instant message",
        },
      ],
      label: "Actions",
    },
    {
      entries: [
        { entries: [portraitMenu], kind: "submenu", label: "Change display picture" },
        tileMenu,
      ],
      label: "Tools",
    },
    helpMenu,
  ] satisfies { label: string; entries: MenuEntry[] }[];

  const chatMenus = (contact: Contact, isMuted: boolean) =>
    [
      {
        entries: [
          {
            kind: "item",
            label: "Close conversation",
            onSelect: () => {
              dispatch({ id: contact.id, type: "close" });
            },
          },
        ],
        label: "File",
      },
      {
        entries: [
          {
            kind: "item",
            label: "Clear conversation",
            onSelect: () => {
              dispatch({ id: contact.id, type: "clear" });
            },
          },
        ],
        label: "Edit",
      },
      {
        entries: [
          {
            checked: view.pictures,
            kind: "check",
            label: "Display pictures",
            onChange: (checked) => {
              setView((current) => ({ ...current, pictures: checked }));
            },
          },
          tileMenu,
        ],
        label: "View",
      },
      {
        entries: [
          {
            disabled: isMuted,
            kind: "item",
            label: "Send a nudge",
            onSelect: () => {
              nudge(contact);
            },
          },
          {
            disabled: isMuted,
            kind: "item",
            label: "Send a wink",
            onSelect: () => {
              wink(contact);
            },
          },
        ],
        label: "Actions",
      },
      helpMenu,
    ] satisfies { label: string; entries: MenuEntry[] }[];

  const renderChat = (frame: Frame) => {
    const contact = everyone.find((option) => option.id === frame.id);

    if (!contact) {
      return null;
    }

    const thread = threadOf(state, contact.id);
    const isBlocked = state.blocked.includes(contact.id);
    const isMuted = isBlocked || state.status === "offline";
    let currentTip = tip;

    if (isBlocked) {
      currentTip = `You have blocked ${contact.name}. Unblock to send messages.`;
    } else if (state.status === "offline") {
      currentTip = "You appear offline. Change your status to send messages.";
    }

    return (
      <MessengerWindow
        key={frame.id}
        data-slot="retro-messenger-conversation"
        title={`${contact.name} - Conversation`}
        icon={<StatusDot status={contact.status} className="border-white" />}
        shakes={thread.shakes}
        {...windowProps(frame)}
      >
        <Conversation
          menus={chatMenus(contact, isMuted)}
          contact={contact}
          thread={thread}
          screenName={screenName}
          picture={portrait}
          showPictures={showPictures && view.pictures}
          tip={currentTip}
          statusLine={
            thread.receivedAt === null
              ? "No messages received yet."
              : `Last message received on ${DATE.format(thread.receivedAt)} at ${TIME.format(thread.receivedAt)}.`
          }
          style={messageStyle}
          onStyleChange={(next) => {
            setMessageStyle((current) => ({ ...current, ...next }));
          }}
          blocked={isBlocked}
          onBlockedChange={(blocked) => {
            dispatch({ blocked, id: contact.id, type: "block" });
          }}
          disabled={isMuted}
          live={!isRunning}
          onDraft={(text) => {
            dispatch({ by: "user", id: contact.id, text, type: "draft" });
          }}
          onSend={() => {
            send(contact, thread.draft);
          }}
          onNudge={() => {
            nudge(contact);
          }}
          onWink={() => {
            wink(contact);
          }}
          onInvite={(kind) => {
            invite(contact, kind);
          }}
          onPlay={(game) => {
            play(contact, game);
          }}
          onSearch={() => {
            dispatch({ id: BUDDY_LIST, type: "open" });
            search.current?.focus();
          }}
        />
      </MessengerWindow>
    );
  };

  return (
    <ChromeContext value={settings}>
      <link rel="stylesheet" href={FONT_SHEET} precedence="default" />
      <div
        data-slot="retro-messenger"
        className={cn(
          settings.className,
          TEXT_BODY,
          "relative isolate size-full min-h-80 overflow-hidden bg-[#008080] text-(--rm-ink) select-none",
          className,
        )}
        {...props}
        ref={root}
        style={{ ...style, ...spacing }}
        onPointerDownCapture={yieldDemo}
        onKeyDownCapture={yieldDemo}
        onWheelCapture={yieldDemo}
      >
        {desktop ? (
          <AnimatePresence>
            {state.frames.map((frame) =>
              frame.id === BUDDY_LIST ? (
                <MessengerWindow
                  key={frame.id}
                  data-slot="retro-messenger-buddy-list"
                  title={appName}
                  icon={<MessengerMark />}
                  shakes={0}
                  {...windowProps(frame)}
                >
                  <BuddyList
                    menus={listMenus}
                    screenName={screenName}
                    personalNote={personalNote}
                    picture={portrait}
                    pictureMenu={[portraitMenu]}
                    status={state.status}
                    onStatusChange={changeStatus}
                    contacts={everyone}
                    showOffline={view.offline}
                    banners={banners}
                    unread={view.unread}
                    onReadMail={() => {
                      setView((current) => ({ ...current, unread: 0 }));
                    }}
                    searchRef={search}
                    onOpenContact={(id) => {
                      dispatch({ id, type: "open" });
                    }}
                    onAddContact={(name) => {
                      dispatch({
                        contact: {
                          id: `added-${state.serial}-${name}`,
                          name,
                          picture: <DisplayPicture name="starry" />,
                          status: "offline",
                        },
                        type: "add",
                      });
                    }}
                  />
                </MessengerWindow>
              ) : (
                renderChat(frame)
              ),
            )}
          </AnimatePresence>
        ) : null}
        <AboutDialog
          appName={appName}
          open={view.about}
          onOpenChange={(about) => {
            setView((current) => ({ ...current, about }));
          }}
        />
      </div>
    </ChromeContext>
  );
};
