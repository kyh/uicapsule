"use client";

import { useRef } from "react";
import type { ComponentProps } from "react";
import { Button } from "@base-ui/react/button";
import { Field } from "@base-ui/react/field";
import { Menu } from "@base-ui/react/menu";
import { AnimatePresence, motion } from "motion/react";
import { AtSign, CornerDownLeft, Plus, Square, X } from "lucide-react";
import { cn } from "cn";

export const iconButton =
  "relative grid size-7 shrink-0 cursor-pointer place-items-center rounded-md text-zinc-400 outline-0 transition-colors after:absolute after:-inset-1 hover:bg-zinc-800 hover:text-zinc-200 focus-visible:outline-2 focus-visible:outline-zinc-300 data-popup-open:bg-zinc-800 data-popup-open:text-zinc-200";

export const menuPopup =
  "min-w-36 origin-(--transform-origin) rounded-lg border border-zinc-700 bg-zinc-900 p-1 text-xs text-zinc-300 shadow-2xl outline-0 transition-[scale,opacity] duration-150 data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0";

export const menuItem =
  "flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 outline-0 select-none data-highlighted:bg-zinc-800 data-highlighted:text-zinc-100";

interface IterationComposerProps {
  attachments: string[];
  /** Label of the older version the next prompt builds on, if one is selected. */
  basedOn?: string;
  busy: boolean;
  draft: string;
  hint?: string;
  mentions: string[];
  onAttach: (names: string[]) => void;
  onClearBase: () => void;
  onDetach: (name: string) => void;
  onDraftChange: (draft: string) => void;
  onSend: () => void;
  onStop: () => void;
  placeholder?: string;
}

const Pill = ({ label, onRemove, text }: { label: string; onRemove: () => void; text: string }) => (
  <motion.span
    layout="position"
    initial={{ opacity: 0, scale: 0.85 }}
    animate={{ opacity: 1, scale: 1 }}
    exit={{ opacity: 0, scale: 0.85 }}
    transition={{ bounce: 0.2, type: "spring", visualDuration: 0.25 }}
    className="flex h-6 max-w-32 min-w-0 items-center gap-1 rounded-md border border-zinc-700 bg-zinc-800/60 pl-2 font-mono text-[10px] text-zinc-300"
  >
    <span className="truncate">{text}</span>
    <Button
      aria-label={label}
      onClick={onRemove}
      className="relative grid size-5 shrink-0 cursor-pointer place-items-center rounded text-zinc-500 outline-0 after:absolute after:-inset-1 hover:text-zinc-200 focus-visible:outline-2 focus-visible:outline-zinc-300"
    >
      <X className="size-3" />
    </Button>
  </motion.span>
);

export const IterationComposer = ({
  attachments,
  basedOn,
  busy,
  className,
  draft,
  hint = "Return to send",
  mentions,
  onAttach,
  onClearBase,
  onDetach,
  onDraftChange,
  onSend,
  onStop,
  placeholder = "Ask follow-up or describe next iteration...",
  ...props
}: IterationComposerProps & Omit<ComponentProps<"div">, keyof IterationComposerProps>) => {
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const empty = draft.trim() === "";

  return (
    <div
      data-slot="iteration-composer"
      className={cn(
        "rounded-xl border border-zinc-800 bg-zinc-900/90 shadow-lg transition-[border-color,box-shadow] focus-within:border-zinc-600 focus-within:ring-1 focus-within:ring-zinc-600",
        className,
      )}
      {...props}
    >
      <Field.Root>
        <Field.Label className="sr-only">Next iteration</Field.Label>
        <Field.Control
          ref={inputRef}
          value={draft}
          placeholder={placeholder}
          onValueChange={onDraftChange}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
              event.preventDefault();
              onSend();
            }
          }}
          render={
            <textarea
              rows={2}
              className="block h-[70px] w-full resize-none bg-transparent px-4 pt-4 text-sm leading-5 text-zinc-200 outline-0 placeholder:text-zinc-500 max-sm:text-base"
            />
          }
        />
      </Field.Root>
      <div className="flex h-10 items-center gap-1 px-3 pb-3">
        <input
          ref={fileRef}
          type="file"
          multiple
          hidden
          onChange={(event) => {
            onAttach(Array.from(event.target.files ?? [], ({ name }) => name));
            event.target.value = "";
          }}
        />
        <Button
          aria-label="Attach file"
          className={iconButton}
          onClick={() => {
            fileRef.current?.click();
          }}
        >
          <Plus className="size-4" />
        </Button>
        <Menu.Root>
          <Menu.Trigger aria-label="Mention element" className={iconButton}>
            <AtSign className="size-4" />
          </Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner side="top" align="start" sideOffset={8} className="z-50">
              <Menu.Popup className={menuPopup} finalFocus={inputRef}>
                {mentions.map((name) => (
                  <Menu.Item
                    key={name}
                    className={cn(menuItem, "font-mono text-[11px]")}
                    onClick={() => {
                      onDraftChange(
                        `${draft}${draft === "" || draft.endsWith(" ") ? "" : " "}@${name} `,
                      );
                    }}
                  >
                    @{name}
                  </Menu.Item>
                ))}
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
        <span className="ml-1 flex min-w-0 flex-1 items-center gap-1.5 overflow-hidden">
          <AnimatePresence initial={false} mode="popLayout">
            {basedOn !== undefined && (
              <Pill
                key="base"
                label="Go back to the latest version"
                onRemove={onClearBase}
                text={`from ${basedOn}`}
              />
            )}
            {attachments.map((name) => (
              <Pill
                key={name}
                label={`Remove ${name}`}
                onRemove={() => {
                  onDetach(name);
                }}
                text={name}
              />
            ))}
          </AnimatePresence>
        </span>
        <span className="hidden shrink-0 px-2 font-mono text-[10px] tracking-widest text-zinc-500 uppercase @lg:block">
          {hint}
        </span>
        <Button
          aria-label={busy ? "Stop" : "Send message"}
          disabled={!busy && empty}
          focusableWhenDisabled
          onClick={busy ? onStop : onSend}
          className="relative grid size-7 shrink-0 cursor-pointer place-items-center rounded-md bg-white text-black outline-0 transition-[background-color,opacity,scale] after:absolute after:-inset-1 hover:bg-zinc-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-300 active:scale-95 data-disabled:cursor-default data-disabled:opacity-50"
        >
          {busy ? (
            <Square className="size-3 fill-current" />
          ) : (
            <CornerDownLeft className="size-4" />
          )}
        </Button>
      </div>
    </div>
  );
};
