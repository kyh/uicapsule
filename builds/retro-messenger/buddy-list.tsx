"use client";

import { useState } from "react";
import type { ReactNode, RefObject } from "react";
import { Button } from "@base-ui/react/button";
import { Collapsible } from "@base-ui/react/collapsible";
import { Field } from "@base-ui/react/field";
import { Input } from "@base-ui/react/input";
import { Popover } from "@base-ui/react/popover";
import {
  ChevronDownIcon,
  FolderOpenIcon,
  MailIcon,
  MailOpenIcon,
  SearchIcon,
  UserRoundPlusIcon,
} from "lucide-react";
import { cn } from "cn";

import {
  DropMenu,
  FOCUS,
  GlossButton,
  INSET,
  MenuBar,
  MessengerMark,
  PictureFrame,
  PopupPanel,
  StatusDot,
  TEXT_BODY,
  TEXT_SMALL,
} from "./chrome";
import type { MenuBarProps, MenuEntry } from "./chrome";
import { PRESENCES } from "./messenger-state";
import type { Contact, Presence } from "./messenger-state";
import { ScrollPane } from "./scroll-pane";

const DEFAULT_BANNERS: readonly string[] = [
  "CLICK HERE TO WIN A FREE MP3 PLAYER!",
  "CONGRATULATIONS! YOU ARE VISITOR 1,000,000!",
  "DOWNLOAD 500 FREE CURSORS!",
];

export interface BuddyListProps {
  menus: MenuBarProps["menus"];
  screenName: string;
  /** Line under the screen name while online. */
  personalNote?: string;
  picture: ReactNode;
  pictureMenu: readonly MenuEntry[];
  status: Presence;
  onStatusChange: (status: Presence) => void;
  contacts: readonly Contact[];
  showOffline: boolean;
  /** Ads at the bottom of the list; a click brings the next one. */
  banners?: readonly string[];
  unread: number;
  onReadMail: () => void;
  searchRef: RefObject<HTMLInputElement | null>;
  onOpenContact: (id: string) => void;
  onAddContact: (name: string) => void;
}

const ContactRow = ({ contact, onOpen }: { contact: Contact; onOpen: () => void }) => {
  const isOffline = contact.status === "offline";

  return (
    <li>
      <Button
        data-slot="retro-messenger-contact"
        onClick={onOpen}
        className={cn(
          "group flex w-full cursor-default items-start gap-1.5 px-3 py-1 text-left hover:bg-(--rm-hover) pointer-coarse:py-2",
          FOCUS,
          "focus-visible:-outline-offset-1",
        )}
      >
        <StatusDot status={contact.status} className="mt-0.5" />
        <span className="flex min-w-0 flex-col">
          <span className={cn("truncate group-hover:underline", isOffline && "text-[#6f6f6f]")}>
            {contact.name}
          </span>
          {contact.note !== undefined && contact.note !== "" && !isOffline ? (
            <span className={cn(TEXT_SMALL, "truncate text-[#707070] italic")}>{contact.note}</span>
          ) : null}
        </span>
      </Button>
    </li>
  );
};

const ContactGroup = ({
  label,
  contacts,
  onOpenContact,
}: {
  label: string;
  contacts: readonly Contact[];
  onOpenContact: (id: string) => void;
}) => (
  <Collapsible.Root defaultOpen className="px-1 py-1">
    <Collapsible.Trigger
      className={cn(
        "group flex w-full cursor-default items-center gap-1 text-left font-bold text-[#333] hover:bg-(--rm-hover) pointer-coarse:py-1.5",
        FOCUS,
        "focus-visible:-outline-offset-1",
      )}
    >
      <ChevronDownIcon
        className="size-3 -rotate-90 fill-current transition-transform duration-150 group-data-panel-open:rotate-0"
        strokeWidth={3}
      />
      {`${label} (${contacts.length})`}
    </Collapsible.Trigger>
    <Collapsible.Panel className="h-(--collapsible-panel-height) overflow-hidden transition-[height] duration-150 ease-out data-ending-style:h-0 data-starting-style:h-0 motion-reduce:transition-none">
      <ul>
        {contacts.map((contact) => (
          <ContactRow
            key={contact.id}
            contact={contact}
            onOpen={() => {
              onOpenContact(contact.id);
            }}
          />
        ))}
      </ul>
    </Collapsible.Panel>
  </Collapsible.Root>
);

const AddContact = ({ onAdd }: { onAdd: (name: string) => void }) => {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger
        render={<GlossButton aria-label="Add a contact" className="size-7.5 shrink-0" />}
      >
        <UserRoundPlusIcon className="size-4 fill-current text-[#2b784a]" />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner align="end" sideOffset={4} className="z-50">
          <Popover.Popup render={<PopupPanel className="w-56 p-2" />}>
            <Popover.Title className="font-bold">Add a contact</Popover.Title>
            <form
              className="mt-1.5 flex items-end gap-1.5"
              onSubmit={(event) => {
                event.preventDefault();

                if (name.trim() !== "") {
                  onAdd(name.trim());
                  setName("");
                  setOpen(false);
                }
              }}
            >
              <Field.Root className="min-w-0 flex-1">
                <Field.Label className="text-[#555]">Screen name</Field.Label>
                <Input
                  value={name}
                  onValueChange={setName}
                  autoComplete="off"
                  maxLength={32}
                  className={cn(
                    INSET,
                    "h-6 w-full bg-white px-1 outline-0 focus-visible:border-(--rm-select) pointer-coarse:h-9 pointer-coarse:text-base",
                  )}
                />
              </Field.Root>
              <GlossButton type="submit" className="h-6 px-2.5 font-bold pointer-coarse:h-9">
                Add
              </GlossButton>
            </form>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
};

const Banner = ({ banners }: { banners: readonly string[] }) => {
  const [index, setIndex] = useState(0);
  const banner = banners[index % Math.max(1, banners.length)];

  return banner === undefined ? null : (
    <Button
      onClick={() => {
        setIndex((current) => current + 1);
      }}
      className={cn(
        TEXT_SMALL,
        FOCUS,
        "mx-1 mb-1 grid h-12.5 shrink-0 cursor-default place-items-center border-t border-[#a0a0a0] bg-white bg-[repeating-linear-gradient(135deg,transparent_0_4px,rgb(0_0_0/0.035)_4px_8px)] px-3 text-center font-bold text-[#6e6e6e] hover:text-(--rm-accent)",
      )}
    >
      {banner}
    </Button>
  );
};

export const BuddyList = ({
  menus,
  screenName,
  personalNote = "<3 pop punk <3",
  picture,
  pictureMenu,
  status,
  onStatusChange,
  contacts,
  showOffline,
  banners = DEFAULT_BANNERS,
  unread,
  onReadMail,
  searchRef,
  onOpenContact,
  onAddContact,
}: BuddyListProps) => {
  const [query, setQuery] = useState("");

  const found = contacts.filter((contact) =>
    contact.name.toLowerCase().includes(query.trim().toLowerCase()),
  );

  const online = found.filter((contact) => contact.status !== "offline");
  const offline = found.filter((contact) => contact.status === "offline");
  const MailGlyph = unread > 0 ? MailIcon : MailOpenIcon;

  return (
    <>
      <MenuBar label="Messenger menu" menus={menus} />
      <div className="flex shrink-0 gap-2 border-b border-(--rm-divider) bg-linear-to-b from-(--rm-head-from) to-(--rm-head-to) p-2">
        <PictureFrame className="size-16 shrink-0">
          {picture}
          <span className="absolute -right-1 -bottom-1 flex rounded-sm bg-white p-px">
            <StatusDot status={status} />
          </span>
        </PictureFrame>
        <div className="flex min-w-0 flex-1 flex-col items-start pt-1">
          <DropMenu
            trigger={
              <button
                type="button"
                className={cn(
                  FOCUS,
                  "flex max-w-full cursor-default items-center gap-1 text-[length:calc(var(--spacing)*3)] font-bold hover:underline",
                )}
              >
                <span className="truncate">{screenName}</span>
                <ChevronDownIcon className="size-3 shrink-0 text-[#666]" strokeWidth={4} />
                <span className="sr-only">, change status</span>
              </button>
            }
            entries={[
              {
                kind: "radio",
                label: "My status",
                onChange: (value) => {
                  const next = PRESENCES.find((presence) => presence.value === value);

                  if (next) {
                    onStatusChange(next.value);
                  }
                },
                options: PRESENCES.map(({ label, value }) => ({
                  icon: <StatusDot status={value} />,
                  label,
                  value,
                })),
                value: status,
              },
            ]}
          />
          <span className="mt-0.5 max-w-full truncate text-[#6b6b6b] italic">
            {status === "online"
              ? personalNote
              : PRESENCES.find((presence) => presence.value === status)?.label}
          </span>
          <div className="mt-auto flex gap-2 text-(--rm-accent)">
            <Button
              aria-label={unread > 0 ? `${unread} new emails` : "No new email"}
              onClick={onReadMail}
              className={cn(FOCUS, "flex cursor-default items-center gap-1 hover:underline")}
            >
              <MailGlyph className="size-4.5" strokeWidth={1.75} />
              {`(${unread})`}
            </Button>
            <DropMenu
              trigger={
                <button
                  type="button"
                  aria-label="Change display picture"
                  className={cn(FOCUS, "cursor-default")}
                >
                  <FolderOpenIcon className="size-4.5" strokeWidth={1.75} />
                </button>
              }
              entries={pictureMenu}
            />
          </div>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2 border-b border-(--rm-divider) bg-linear-to-b from-white to-(--rm-hover) px-2 py-1.5">
        <div className={cn(INSET, "flex min-w-0 flex-1 items-center bg-white pl-1")}>
          <SearchIcon className="size-3 shrink-0 text-[#707070]" />
          <Input
            ref={searchRef}
            aria-label="Search contacts"
            placeholder="Search contacts..."
            value={query}
            onValueChange={setQuery}
            className="h-6 w-full min-w-0 bg-transparent px-1 outline-0 placeholder:text-[#6f6f6f] placeholder:italic pointer-coarse:text-base"
          />
        </div>
        <AddContact onAdd={onAddContact} />
      </div>
      <ScrollPane className={cn(INSET, "m-1 bg-white")}>
        {online.length > 0 ? (
          <ContactGroup label="Online" contacts={online} onOpenContact={onOpenContact} />
        ) : null}
        {showOffline && offline.length > 0 ? (
          <ContactGroup label="Offline" contacts={offline} onOpenContact={onOpenContact} />
        ) : null}
        {found.length === 0 ? (
          <p className="px-3 py-2 text-[#6f6f6f] italic">No contacts match this name.</p>
        ) : null}
      </ScrollPane>
      <Banner banners={banners} />
      <div
        className={cn(
          TEXT_BODY,
          "flex h-5.5 shrink-0 items-center gap-1 border-t border-[#d1d1d1] bg-[#ebebeb] px-2 text-[#333] shadow-[inset_0_1px_0_#fff]",
        )}
      >
        <MessengerMark className="size-3.5" />
        {status === "offline" ? "Appearing offline" : "Connected"}
      </div>
    </>
  );
};
