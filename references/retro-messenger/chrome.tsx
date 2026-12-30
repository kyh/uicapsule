"use client";

import { createContext, use } from "react";
import type { ComponentProps, CSSProperties, ReactElement, ReactNode } from "react";
import { Button } from "@base-ui/react/button";
import { Menu } from "@base-ui/react/menu";
import { Menubar } from "@base-ui/react/menubar";
import { cva } from "class-variance-authority";
import type { VariantProps } from "class-variance-authority";
import { CheckIcon, ChevronRightIcon } from "lucide-react";
import { cn } from "cn";

import type { Presence } from "./messenger-state";

export const TEXT_BODY = "text-[length:calc(var(--spacing)*2.75)] leading-[1.45]";
export const TEXT_SMALL = "text-[length:calc(var(--spacing)*2.5)] leading-[1.45]";

export const FOCUS =
  "outline-0 focus-visible:outline-1 focus-visible:outline-dotted focus-visible:outline-offset-1 focus-visible:outline-(--rm-ink)";

export const chrome = cva(
  "[--rm-ink:#1b1b1b] [font-family:Tahoma,'Segoe_UI',Inter,Verdana,'DejaVu_Sans',sans-serif]",
  {
    defaultVariants: { theme: "blue" },
    variants: {
      theme: {
        blue: "[--rm-accent:#0047b3] [--rm-button-edge:#83a6d4] [--rm-button-from:#69a4ea] [--rm-button-to:#2059d2] [--rm-divider:#a6c0e1] [--rm-frame:#0054e3] [--rm-head-from:#e2effc] [--rm-head-to:#c8ddf4] [--rm-hover:#eaf2fb] [--rm-select:#316ac5] [--rm-soft:#f0f6ff] [--rm-surface:#e6f1ff] [--rm-title-a:#d7e5f5] [--rm-title-b:#aec8eb] [--rm-title-c:#92b5e2] [--rm-title-d:#a9c6ea]",
        olive:
          "[--rm-accent:#4b6313] [--rm-button-edge:#a5b57e] [--rm-button-from:#b3c587] [--rm-button-to:#6d8537] [--rm-divider:#c3cda4] [--rm-frame:#7a8f45] [--rm-head-from:#f4f7e6] [--rm-head-to:#dbe3bf] [--rm-hover:#f1f5e2] [--rm-select:#7c9142] [--rm-soft:#f7f9ee] [--rm-surface:#eff3df] [--rm-title-a:#e8eed3] [--rm-title-b:#c8d4a1] [--rm-title-c:#a9ba77] [--rm-title-d:#bfcc95]",
        rose: "[--rm-accent:#a3155f] [--rm-button-edge:#dc9fbf] [--rm-button-from:#f0a3c6] [--rm-button-to:#c93c80] [--rm-divider:#ecc0d5] [--rm-frame:#cc3b80] [--rm-head-from:#fff0f7] [--rm-head-to:#f9d3e4] [--rm-hover:#fdeef5] [--rm-select:#c23f7e] [--rm-soft:#fff5fa] [--rm-surface:#fdeaf3] [--rm-title-a:#fbe2ee] [--rm-title-b:#f3bcd6] [--rm-title-c:#e593ba] [--rm-title-d:#f0b2cf]",
        silver:
          "[--rm-accent:#4a4d73] [--rm-button-edge:#a9acc0] [--rm-button-from:#b9bcd2] [--rm-button-to:#6f7396] [--rm-divider:#c9cbd9] [--rm-frame:#7b7e9c] [--rm-head-from:#f7f7fb] [--rm-head-to:#dfe0ea] [--rm-hover:#f0f0f6] [--rm-select:#72769c] [--rm-soft:#f7f7fb] [--rm-surface:#eeeef5] [--rm-title-a:#eeeef5] [--rm-title-b:#cfd0de] [--rm-title-c:#b0b2c8] [--rm-title-d:#c6c8d9]",
      },
    },
  },
);

export type MessengerTheme = NonNullable<VariantProps<typeof chrome>["theme"]>;

interface ChromeSettings {
  className: string;
  style: CSSProperties;
}

export const ChromeContext = createContext<ChromeSettings>({ className: chrome(), style: {} });

export const PopupPanel = ({ className, ...props }: ComponentProps<"div">) => {
  const settings = use(ChromeContext);

  return (
    <div
      className={cn(
        settings.className,
        TEXT_BODY,
        "min-w-36 origin-(--transform-origin) border border-[#8a8a8a] bg-white p-0.5 text-(--rm-ink) shadow-[2px_2px_4px_rgb(0_0_0/0.35)] outline-0 transition-opacity duration-100 select-none data-ending-style:opacity-0 data-starting-style:opacity-0",
        className,
      )}
      {...props}
      style={{ ...settings.style, ...props.style }}
    />
  );
};

export type MenuEntry =
  | {
      kind: "item";
      label: string;
      icon?: ReactNode;
      disabled?: boolean;
      onSelect: () => void;
    }
  | { kind: "check"; label: string; checked: boolean; onChange: (checked: boolean) => void }
  | {
      kind: "radio";
      label: string;
      value: string;
      options: readonly { value: string; label: string; icon?: ReactNode }[];
      onChange: (value: string) => void;
    }
  | { kind: "submenu"; label: string; entries: readonly MenuEntry[] }
  | { kind: "separator"; label: string };

const ITEM =
  "relative flex min-h-5 w-full cursor-default items-center gap-1.5 py-0.5 pr-5 pl-5.5 outline-0 data-disabled:text-[#9a9a9a] data-highlighted:bg-(--rm-select) data-highlighted:text-white pointer-coarse:min-h-8";

const ITEM_MARK = "absolute left-1.5 grid size-3 place-items-center";

const MenuEntryView = ({ entry }: { entry: MenuEntry }) => {
  if (entry.kind === "check") {
    return (
      <Menu.CheckboxItem
        checked={entry.checked}
        onCheckedChange={(checked) => {
          entry.onChange(checked);
        }}
        className={ITEM}
        closeOnClick
      >
        <Menu.CheckboxItemIndicator className={ITEM_MARK}>
          <CheckIcon className="size-3" strokeWidth={3} />
        </Menu.CheckboxItemIndicator>
        {entry.label}
      </Menu.CheckboxItem>
    );
  }

  if (entry.kind === "radio") {
    return (
      <Menu.RadioGroup
        aria-label={entry.label}
        value={entry.value}
        onValueChange={(value: string) => {
          entry.onChange(value);
        }}
      >
        {entry.options.map((option) => (
          <Menu.RadioItem key={option.value} value={option.value} className={ITEM} closeOnClick>
            <Menu.RadioItemIndicator className={ITEM_MARK}>
              <span className="size-1.5 rounded-full bg-current" />
            </Menu.RadioItemIndicator>
            {option.icon}
            {option.label}
          </Menu.RadioItem>
        ))}
      </Menu.RadioGroup>
    );
  }

  if (entry.kind === "submenu") {
    return (
      <Menu.SubmenuRoot>
        <Menu.SubmenuTrigger
          className={cn(ITEM, "data-popup-open:bg-(--rm-select) data-popup-open:text-white")}
        >
          {entry.label}
          <ChevronRightIcon className="absolute right-1 size-3" />
        </Menu.SubmenuTrigger>
        <MenuPopup entries={entry.entries} side="right" sideOffset={-2} />
      </Menu.SubmenuRoot>
    );
  }

  if (entry.kind === "separator") {
    return <Menu.Separator className="mx-0.5 my-1 h-px bg-[#cfcfcf]" />;
  }

  return (
    <Menu.Item
      disabled={entry.disabled}
      onClick={() => {
        entry.onSelect();
      }}
      className={ITEM}
    >
      {entry.icon}
      {entry.label}
    </Menu.Item>
  );
};

const MenuPopup = ({
  entries,
  ...positioner
}: { entries: readonly MenuEntry[] } & Pick<Menu.Positioner.Props, "side" | "sideOffset">) => (
  <Menu.Portal>
    <Menu.Positioner align="start" className="z-50 outline-0" {...positioner}>
      <Menu.Popup data-slot="retro-messenger-menu" render={<PopupPanel />}>
        {entries.map((entry) => (
          <MenuEntryView key={entry.label} entry={entry} />
        ))}
      </Menu.Popup>
    </Menu.Positioner>
  </Menu.Portal>
);

export interface MenuBarProps {
  /** Accessible name of the bar. */
  label: string;
  menus: readonly { label: string; entries: readonly MenuEntry[] }[];
}

export const MenuBar = ({ label, menus }: MenuBarProps) => (
  <Menubar
    aria-label={label}
    className="flex shrink-0 gap-1 border-b border-[#d1d1d1] bg-linear-to-b from-[#fcfcfc] to-[#efefef] px-1.5 py-0.5"
  >
    {menus.map((menu) => (
      <Menu.Root key={menu.label}>
        <Menu.Trigger className="cursor-default px-1.5 py-px text-(--rm-ink) outline-0 first-letter:underline hover:bg-(--rm-select) hover:text-white focus-visible:bg-(--rm-select) focus-visible:text-white data-popup-open:bg-(--rm-select) data-popup-open:text-white pointer-coarse:py-1.5">
          {menu.label}
        </Menu.Trigger>
        <MenuPopup entries={menu.entries} side="bottom" sideOffset={0} />
      </Menu.Root>
    ))}
  </Menubar>
);

export const DropMenu = ({
  entries,
  trigger,
}: {
  entries: readonly MenuEntry[];
  trigger: ReactElement;
}) => (
  <Menu.Root modal={false}>
    <Menu.Trigger render={trigger} />
    <MenuPopup entries={entries} side="bottom" sideOffset={2} />
  </Menu.Root>
);

export const glossButton = cva(
  "relative flex items-center justify-center rounded-[3px] border border-(--rm-button-edge) bg-linear-to-b from-[#f7fafd] to-(--rm-head-to) text-(--rm-ink) hover:border-(--rm-select) hover:from-white hover:to-(--rm-surface) active:from-(--rm-head-to) active:to-[#f4f8fc] active:shadow-[inset_1px_1px_2px_rgb(0_0_0/0.2)] data-disabled:pointer-events-none data-disabled:text-[#a0a0a0]",
);

export const GlossButton = ({
  className,
  ...props
}: Omit<Button.Props, "className"> & { className?: string }) => (
  <Button className={cn(glossButton(), FOCUS, className)} {...props} />
);

const statusDot = cva(
  "relative inline-block size-2.5 shrink-0 border border-black/30 bg-linear-to-br shadow-[inset_1px_1px_2px_rgb(255_255_255/0.5)]",
  {
    variants: {
      status: {
        away: "from-[#ffd24d] to-[#eaa600]",
        busy: "from-[#ff6b6b] to-[#d31212]",
        offline: "from-[#d0d0d0] to-[#9a9a9a]",
        online: "from-[#7dda3f] to-[#47a111]",
        phone: "from-[#ff6b6b] to-[#d31212]",
      } satisfies Record<Presence, string>,
    },
  },
);

export const StatusDot = ({
  status,
  className,
  ...props
}: { status: Presence } & ComponentProps<"span">) => (
  <span
    aria-hidden
    data-status={status}
    className={cn(statusDot({ status }), className)}
    {...props}
  />
);

export const INSET = "border border-t-[#a0a0a0] border-r-white border-b-white border-l-[#a0a0a0]";

export const OUTSET = "border border-t-white border-r-[#a0a0a0] border-b-[#a0a0a0] border-l-white";

export const PictureFrame = ({ className, ...props }: ComponentProps<"div">) => (
  <div
    className={cn(
      "relative border border-[#a5b6ce] bg-white p-0.5 shadow-[inset_1px_1px_3px_rgb(0_0_0/0.1)]",
      className,
    )}
    {...props}
  />
);

export const MessengerMark = ({ className, ...props }: ComponentProps<"svg">) => (
  <svg
    aria-hidden
    viewBox="0 0 32 32"
    className={cn("block size-4 drop-shadow-sm", className)}
    {...props}
  >
    <path
      d="M12 3c6 0 10 3.5 10 8s-4 8-10 8c-1.2 0-2.3-.1-3.3-.4L4 22l1.2-5C3.2 15.5 2 13.4 2 11c0-4.5 4-8 10-8z"
      fill="#f58a1f"
      stroke="#fff"
      strokeWidth="1.5"
    />
    <path
      d="M21 12c5.5 0 9.5 3.2 9.5 7.5 0 2.3-1.1 4.2-2.9 5.600l1.1 4.7-4.7-3c-1 .2-2 .3-3 .3-5.5 0-9.5-3.2-9.5-7.600S15.5 12 21 12z"
      fill="#59b52c"
      stroke="#fff"
      strokeWidth="1.5"
    />
    <circle cx="17" cy="19.3" r="1.6" fill="#fff" />
    <circle cx="21.5" cy="19.3" r="1.6" fill="#fff" />
    <circle cx="26" cy="19.3" r="1.6" fill="#fff" />
  </svg>
);
