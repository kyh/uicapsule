"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { Input } from "@base-ui/react/input";
import { Popover } from "@base-ui/react/popover";
import { Toggle } from "@base-ui/react/toggle";
import { Toolbar } from "@base-ui/react/toolbar";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  ALargeSmallIcon,
  BellRingIcon,
  ChevronDownIcon,
  Gamepad2Icon,
  PhoneIcon,
  SearchIcon,
  SparklesIcon,
  UserRoundMinusIcon,
  VideoIcon,
} from "lucide-react";
import { Button } from "@base-ui/react/button";
import { cn } from "cn";

import {
  DropMenu,
  FOCUS,
  GlossButton,
  INSET,
  MenuBar,
  OUTSET,
  PictureFrame,
  PopupPanel,
  TEXT_SMALL,
} from "./chrome";
import type { MenuBarProps, MenuEntry } from "./chrome";
import { EMOTICONS, Emoticon, MessageText } from "./emoticons";
import type { EmoticonCode } from "./emoticons";
import type { Contact, Message, MessageFont, Thread } from "./messenger-state";
import { ScrollPane } from "./scroll-pane";

const FONTS = {
  classic: "[font-family:Arial,'Liberation_Sans',Helvetica,sans-serif]",
  comic: "[font-family:'Comic_Sans_MS','Comic_Neue','Comic_Sans',cursive]",
  typewriter: "[font-family:'Courier_New','Liberation_Mono',Courier,monospace]",
} satisfies Record<MessageFont, string>;

const FONT_OPTIONS = [
  { label: "Classic", value: "classic" },
  { label: "Comic", value: "comic" },
  { label: "Typewriter", value: "typewriter" },
] satisfies { label: string; value: MessageFont }[];

const INKS = [
  { label: "Black", value: "#000000" },
  { label: "Purple", value: "#800080" },
  { label: "Navy", value: "#000080" },
  { label: "Green", value: "#007a33" },
  { label: "Red", value: "#c00000" },
  { label: "Hot pink", value: "#c8157a" },
];

export interface MessageStyle {
  font: MessageFont;
  color: string;
}

const Bubble = ({
  message,
  name,
  ink,
  showName,
}: {
  message: Extract<Message, { kind: "text" }>;
  name: string;
  ink: MessageStyle;
  showName: boolean;
}) => {
  const isMine = message.from === "me";

  return (
    <div className={cn("flex max-w-[90%] flex-col", isMine ? "items-end self-end" : "items-start")}>
      {showName ? <span className="mb-0.5 text-[#6f6f6f]">{`${name} says:`}</span> : null}
      <p
        className={cn(
          FONTS[ink.font],
          "rounded-[4px] border px-2 py-1 wrap-anywhere whitespace-pre-wrap shadow-sm",
          isMine ? "border-(--rm-head-to) bg-(--rm-soft) text-right" : "border-[#e0e0e0] bg-white",
        )}
        style={{ color: ink.color }}
      >
        <MessageText>{message.text}</MessageText>
      </p>
    </div>
  );
};

const WinkBurst = ({ code }: { code: EmoticonCode }) => {
  const reduced = useReducedMotion() === true;

  return (
    <motion.div
      aria-hidden
      className="pointer-events-none absolute inset-0 z-10 grid place-items-center"
      initial={{ opacity: 0 }}
      animate={{ opacity: [0, 1, 1, 0] }}
      transition={{ duration: 2, times: [0, 0.08, 0.8, 1] }}
    >
      <motion.div
        className="drop-shadow-[0_8px_10px_rgb(0_0_0/0.3)]"
        initial={reduced ? false : { rotate: -40, scale: 0.1, y: 60 }}
        animate={reduced ? undefined : { rotate: [-40, 14, -10, 8, 0], scale: 1, y: 0 }}
        transition={{
          default: { bounce: 0.45, type: "spring", visualDuration: 0.5 },
          rotate: { duration: 1.3, ease: "easeOut" },
        }}
      >
        <Emoticon code={code} className="block size-28" />
      </motion.div>
    </motion.div>
  );
};

const Transcript = ({
  tip,
  thread,
  contact,
  screenName,
  style,
  live,
}: {
  tip: string;
  thread: Thread;
  contact: Contact;
  screenName: string;
  style: MessageStyle;
  live: boolean;
}) => {
  const viewport = useRef<HTMLDivElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const isPinned = useRef(true);
  const seenHeight = useRef(0);
  const last = thread.messages.at(-1);
  const sentId = last?.kind === "text" && last.from === "me" ? last.id : undefined;

  useLayoutEffect(() => {
    if (sentId !== undefined) {
      isPinned.current = true;
    }
  }, [sentId]);

  useEffect(() => {
    const element = viewport.current;
    const content = log.current;

    if (!element || !content) {
      return () => null;
    }

    const observer = new ResizeObserver(() => {
      seenHeight.current = element.scrollHeight;

      if (isPinned.current) {
        element.scrollTop = element.scrollHeight;
      }
    });

    observer.observe(content);
    observer.observe(element);

    return () => {
      observer.disconnect();
    };
  }, []);

  const theirs = { color: contact.color ?? "#000000", font: contact.font ?? "classic" };

  return (
    <div className={cn(INSET, "relative flex min-h-0 flex-1 flex-col overflow-hidden bg-white")}>
      {tip === "" ? null : (
        <p className="shrink-0 border-b border-[#e0e0e0] bg-[#ffffe1] p-2 text-[#5f5f5f]">{tip}</p>
      )}
      <ScrollPane
        viewportRef={viewport}
        onScroll={({ currentTarget: { clientHeight, scrollHeight, scrollTop } }) => {
          if (scrollHeight === seenHeight.current) {
            isPinned.current = scrollHeight - scrollTop - clientHeight < 24;
          }
        }}
      >
        <div
          ref={log}
          role="log"
          aria-label={`Messages with ${contact.name}`}
          aria-live={live ? "polite" : "off"}
          className="flex flex-col gap-2 p-2 select-text"
        >
          <div
            className={cn(
              TEXT_SMALL,
              "my-0.5 flex items-center gap-2 text-[#767676] before:h-px before:flex-1 before:bg-[#e0e0e0] after:h-px after:flex-1 after:bg-[#e0e0e0]",
            )}
          >
            Today
          </div>
          {thread.messages.map((message, index) => {
            if (message.kind === "notice") {
              return (
                <p
                  key={message.id}
                  className={cn(
                    "px-4 text-center",
                    message.tone === "nudge" ? "font-bold text-[#d40000]" : "text-[#5f5f5f]",
                  )}
                >
                  {message.text}
                </p>
              );
            }

            const before = thread.messages[index - 1];

            return (
              <Bubble
                key={message.id}
                message={message}
                name={message.from === "me" ? screenName : contact.name}
                ink={message.from === "me" ? style : theirs}
                showName={before?.kind !== "text" || before.from !== message.from}
              />
            );
          })}
        </div>
      </ScrollPane>
      <p className="h-5 shrink-0 truncate border-t border-[#f0f0f0] bg-white px-2 leading-5 text-[#5f5f5f] italic">
        {thread.typing ? `${contact.name} is typing a message...` : null}
      </p>
      {thread.wink ? <WinkBurst key={thread.wink.id} code={thread.wink.code} /> : null}
    </div>
  );
};

const TOOL = cn(
  FOCUS,
  "flex shrink-0 cursor-default items-center gap-1 rounded-[3px] px-1 py-0.5 text-[#333] hover:bg-(--rm-hover) data-popup-open:bg-(--rm-hover) pointer-coarse:py-2",
);

const Caret = () => (
  <ChevronDownIcon aria-hidden className="size-2.5 text-[#555]" strokeWidth={4} />
);

export interface ConversationProps {
  menus: MenuBarProps["menus"];
  contact: Contact;
  thread: Thread;
  screenName: string;
  picture: ReactNode;
  showPictures: boolean;
  tip: string;
  statusLine: string;
  style: MessageStyle;
  onStyleChange: (style: Partial<MessageStyle>) => void;
  blocked: boolean;
  onBlockedChange: (blocked: boolean) => void;
  disabled: boolean;
  /** Announce incoming messages; off while the demo is talking to itself. */
  live: boolean;
  onDraft: (text: string) => void;
  onSend: () => void;
  onNudge: () => void;
  onWink: () => void;
  onInvite: (kind: "video" | "voice") => void;
  onPlay: (game: "dice" | "coin") => void;
  onSearch: () => void;
}

export const Conversation = ({
  menus,
  contact,
  thread,
  screenName,
  picture,
  showPictures,
  tip,
  statusLine,
  style,
  onStyleChange,
  blocked,
  onBlockedChange,
  disabled,
  live,
  onDraft,
  onSend,
  onNudge,
  onWink,
  onInvite,
  onPlay,
  onSearch,
}: ConversationProps) => {
  const field = useRef<HTMLTextAreaElement>(null);
  const [pickerOpen, setPickerOpen] = useState(false);

  const videoMenu: MenuEntry[] = [
    {
      kind: "item",
      label: "Start a video conversation",
      onSelect: () => {
        onInvite("video");
      },
    },
  ];

  const callMenu: MenuEntry[] = [
    {
      kind: "item",
      label: "Call the computer",
      onSelect: () => {
        onInvite("voice");
      },
    },
  ];

  const gamesMenu: MenuEntry[] = [
    {
      kind: "item",
      label: "Roll the dice",
      onSelect: () => {
        onPlay("dice");
      },
    },
    {
      kind: "item",
      label: "Flip a coin",
      onSelect: () => {
        onPlay("coin");
      },
    },
  ];

  const insert = (code: string) => {
    const element = field.current;
    const at = element?.selectionStart ?? thread.draft.length;
    const end = element?.selectionEnd ?? at;
    const lead = at === 0 || thread.draft[at - 1] === " " ? "" : " ";
    onDraft(`${thread.draft.slice(0, at)}${lead}${code} ${thread.draft.slice(end)}`);
    setPickerOpen(false);
  };

  return (
    <>
      <MenuBar label={`Conversation menu for ${contact.name}`} menus={menus} />
      <Toolbar.Root
        aria-label="Conversation tools"
        className="flex shrink-0 items-center gap-1.5 overflow-hidden border-b border-(--rm-divider) bg-linear-to-b from-white to-(--rm-hover) px-1.5 py-1"
      >
        <Toolbar.Button
          render={
            <Toggle
              pressed={blocked}
              onPressedChange={onBlockedChange}
              aria-label="Block contact"
            />
          }
          className={cn(TOOL, "data-pressed:bg-[#fbe0de]")}
        >
          <UserRoundMinusIcon className="size-4 fill-current text-[#c43e3e]" />
          {blocked ? "Blocked" : "Block"}
        </Toolbar.Button>
        <Toolbar.Separator className="mx-1 h-4 w-px bg-(--rm-divider)" />
        <DropMenu
          entries={videoMenu}
          trigger={
            <Toolbar.Button disabled={disabled} className={TOOL}>
              <VideoIcon className="size-4.5 fill-current text-(--rm-select)" />
              Video
              <Caret />
            </Toolbar.Button>
          }
        />
        <DropMenu
          entries={callMenu}
          trigger={
            <Toolbar.Button disabled={disabled} className={TOOL}>
              <PhoneIcon className="size-3.5 fill-current text-[#2b784a]" />
              Call
              <Caret />
            </Toolbar.Button>
          }
        />
        <DropMenu
          entries={gamesMenu}
          trigger={
            <Toolbar.Button disabled={disabled} className={TOOL}>
              <Gamepad2Icon className="size-4.5 text-[#c98a00]" />
              Games
              <Caret />
            </Toolbar.Button>
          }
        />
      </Toolbar.Root>
      <div className="flex min-h-0 flex-1 gap-1 p-1">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <Transcript
            tip={tip}
            thread={thread}
            contact={contact}
            screenName={screenName}
            style={style}
            live={live}
          />
          <Toolbar.Root
            aria-label="Message formatting"
            className={cn(
              INSET,
              "flex h-6 shrink-0 items-center gap-1 bg-white px-1 pointer-coarse:h-9",
            )}
          >
            <DropMenu
              entries={[
                {
                  kind: "radio",
                  label: "Font",
                  onChange: (value) => {
                    const font = FONT_OPTIONS.find((option) => option.value === value)?.value;
                    onStyleChange({ font });
                  },
                  options: FONT_OPTIONS,
                  value: style.font,
                },
              ]}
              trigger={
                <Toolbar.Button aria-label="Change font" className={TOOL}>
                  <ALargeSmallIcon className="size-4" />
                </Toolbar.Button>
              }
            />
            <DropMenu
              entries={[
                {
                  kind: "radio",
                  label: "Text color",
                  onChange: (color) => {
                    onStyleChange({ color });
                  },
                  options: INKS.map((ink) => ({
                    ...ink,
                    icon: (
                      <span
                        className="size-3 border border-[#999]"
                        style={{ backgroundColor: ink.value }}
                      />
                    ),
                  })),
                  value: style.color,
                },
              ]}
              trigger={
                <Toolbar.Button aria-label="Change text color" className={TOOL}>
                  <span
                    className="size-3 border border-[#999]"
                    style={{ backgroundColor: style.color }}
                  />
                </Toolbar.Button>
              }
            />
            <Toolbar.Separator className="mx-1 h-3 w-px bg-[#ccc]" />
            <Popover.Root open={pickerOpen} onOpenChange={setPickerOpen}>
              <Popover.Trigger
                render={
                  <Toolbar.Button
                    aria-label="Insert an emoticon"
                    disabled={disabled}
                    className={TOOL}
                  />
                }
              >
                <Emoticon code=":)" aria-hidden className="size-3.5" />
                <Caret />
              </Popover.Trigger>
              <Popover.Portal>
                <Popover.Positioner side="top" align="start" sideOffset={4} className="z-50">
                  <Popover.Popup
                    aria-label="Emoticons"
                    finalFocus={field}
                    render={<PopupPanel className="grid min-w-0 grid-cols-4 gap-0.5 p-1" />}
                  >
                    {EMOTICONS.map(({ code, label }) => (
                      <Button
                        key={code}
                        aria-label={label}
                        onClick={() => {
                          insert(code);
                        }}
                        className={cn(
                          FOCUS,
                          "grid size-7 place-items-center border border-transparent hover:border-(--rm-button-edge) hover:bg-(--rm-hover)",
                        )}
                      >
                        <Emoticon code={code} className="size-5" />
                      </Button>
                    ))}
                  </Popover.Popup>
                </Popover.Positioner>
              </Popover.Portal>
            </Popover.Root>
            <Toolbar.Button
              aria-label="Send a wink"
              disabled={disabled}
              onClick={onWink}
              className={TOOL}
            >
              <SparklesIcon className="size-3.5 text-[#d79300]" />
            </Toolbar.Button>
            <Toolbar.Button
              aria-label="Send a nudge"
              disabled={disabled}
              onClick={onNudge}
              className={TOOL}
            >
              <BellRingIcon className="size-3.5 text-[#c43e3e]" />
            </Toolbar.Button>
          </Toolbar.Root>
          <form
            className="flex h-15.5 shrink-0 gap-1"
            onSubmit={(event) => {
              event.preventDefault();
              onSend();
            }}
          >
            <Input
              ref={field}
              aria-label={`Message to ${contact.name}`}
              disabled={disabled}
              value={thread.draft}
              onValueChange={onDraft}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                  event.preventDefault();
                  onSend();
                }
              }}
              render={<textarea />}
              className={cn(
                INSET,
                FONTS[style.font],
                "min-w-0 flex-1 resize-none bg-white p-1 text-[length:calc(var(--spacing)*3)] leading-snug outline-0 focus-visible:border-(--rm-select) data-disabled:bg-[#f3f3f3] pointer-coarse:text-base",
              )}
              style={{ color: style.color }}
            />
            <div className="flex w-15 shrink-0 flex-col justify-end">
              <GlossButton
                type="submit"
                disabled={disabled || thread.draft.trim() === ""}
                focusableWhenDisabled
                className="h-9 w-full font-bold"
              >
                Send
              </GlossButton>
              <Button
                aria-label="Search contacts"
                onClick={onSearch}
                className={cn(
                  FOCUS,
                  "mt-1 flex cursor-default items-center justify-center gap-0.5 text-[length:calc(var(--spacing)*2.25)] text-[#5f5f5f] hover:underline",
                )}
              >
                <SearchIcon className="size-2.5" />
                Search
              </Button>
            </div>
          </form>
        </div>
        <AnimatePresence initial={false}>
          {showPictures ? (
            <motion.div
              key="pictures"
              className="flex w-23.5 shrink-0 flex-col justify-between"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.12 }}
            >
              <div className={cn(OUTSET, "bg-white p-1")}>
                <PictureFrame className="aspect-square">{contact.picture}</PictureFrame>
              </div>
              <div className={cn(OUTSET, "bg-white p-1")}>
                <PictureFrame className="aspect-square">{picture}</PictureFrame>
              </div>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>
      <p
        className={cn(
          TEXT_SMALL,
          "h-5 shrink-0 truncate border-t border-[#d1d1d1] bg-[#ebebeb] px-2 leading-5 text-[#5f5f5f] shadow-[inset_0_1px_0_#fff]",
        )}
      >
        {statusLine}
      </p>
    </>
  );
};
