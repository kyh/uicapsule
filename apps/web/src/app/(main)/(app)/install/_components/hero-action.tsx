"use client";

import { ArrowUpRightIcon, ChevronDownIcon, CopyIcon } from "lucide-react";
import { Button, ButtonPrimitive, buttonVariants } from "@repo/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLinkItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@repo/ui/components/dropdown-menu";
import { CopyStateIcon, useCopyToClipboard } from "@repo/ui/components/copy-button";
import { toast } from "@repo/ui/components/toast";

import type { GuideInstall } from "#/lib/agent/site-pages.ts";

const copyFailed = (label: string) => (error: Error) => {
  console.error(`Failed to copy "${label}":`, error);
  toast.error("Couldn't copy to the clipboard.");
};

const useCopy = (label: string, value: string, onCopy?: () => void) => {
  const { copy, isCopied } = useCopyToClipboard({ onCopy, onError: copyFailed(label), value });

  return {
    copied: isCopied,
    copy: () => {
      void copy();
    },
  };
};

const CopyActionButton = ({ label, value }: { label: string; value: string }) => {
  const { copied, copy } = useCopy(label, value);

  return (
    <Button size="lg" variant="outline" onClick={copy}>
      <span aria-hidden="true" data-icon="inline-start" className="inline-flex">
        <CopyStateIcon copied={copied} className="size-4 text-current" />
      </span>
      {label}
      <span className="sr-only" aria-live="polite">
        {copied ? "Copied" : ""}
      </span>
    </Button>
  );
};

/**
 * An install as a button: its store listing, or a copy of its command or prompt. Listings are
 * the filled buttons, so the ones that install in a click lead.
 */
export const InstallButton = ({ install }: { install: GuideInstall }) => {
  if (install.link !== undefined) {
    return (
      <a
        href={install.link.href}
        target="_blank"
        rel="noreferrer"
        className={buttonVariants({ size: "lg" })}
      >
        <span className="cap-center">{install.link.label}</span>
        <ArrowUpRightIcon aria-hidden="true" data-icon="inline-end" />
      </a>
    );
  }

  if (install.code === undefined || install.copyLabel === undefined) {
    return null;
  }

  return <CopyActionButton label={install.copyLabel} value={install.code.text} />;
};

const MenuText = ({ install }: { install: GuideInstall }) => (
  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
    <span>{install.title}</span>
    <span className="text-muted-foreground text-xs leading-snug text-pretty">{install.blurb}</span>
  </span>
);

const menuItemClassName = "gap-4 py-2";

const CopyMenuItem = ({
  install,
  label,
  value,
}: {
  install: GuideInstall;
  label: string;
  value: string;
}) => {
  const { copy } = useCopy(label, value, () => {
    toast.success(`${install.title}: copied.`);
  });

  return (
    <DropdownMenuItem className={menuItemClassName} aria-label={label} onClick={copy}>
      <MenuText install={install} />
      <CopyIcon aria-hidden="true" className="text-muted-foreground" />
    </DropdownMenuItem>
  );
};

/**
 * Every install behind one button: hover opens it with a pointer, a tap opens it on touch. Store
 * listings come first, then the commands, configs and prompts to copy.
 */
export const InstallMenu = ({ installs, label }: { installs: GuideInstall[]; label: string }) => {
  const listings = installs.filter((install) => install.link !== undefined);

  const copies = installs.filter(
    (install) => install.link === undefined && install.code !== undefined,
  );

  return (
    <DropdownMenu>
      <DropdownMenuTrigger openOnHover delay={80} className={buttonVariants({ size: "lg" })}>
        <span className="cap-center">{label}</span>
        <ChevronDownIcon
          aria-hidden="true"
          data-icon="inline-end"
          className="transition-transform duration-200 ease-out group-data-popup-open/button:rotate-180"
        />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={8} className="w-80">
        {listings.map((install) =>
          install.link === undefined ? null : (
            <DropdownMenuLinkItem
              key={install.title}
              href={install.link.href}
              target="_blank"
              rel="noreferrer"
              aria-label={install.link.label}
              className={menuItemClassName}
            >
              <MenuText install={install} />
              <ArrowUpRightIcon aria-hidden="true" className="text-muted-foreground" />
            </DropdownMenuLinkItem>
          ),
        )}
        {listings.length > 0 && copies.length > 0 && <DropdownMenuSeparator />}
        {copies.map((install) =>
          install.code === undefined ? null : (
            <CopyMenuItem
              key={install.title}
              install={install}
              label={install.copyLabel ?? `Copy ${install.code.label ?? "it"}`}
              value={install.code.text}
            />
          ),
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

const rowClassName =
  "group hover:bg-muted focus-visible:ring-ring/50 flex w-full items-center gap-4 px-4 py-3 text-left transition-colors outline-none focus-visible:ring-3 focus-visible:ring-inset";

const hintClassName =
  "text-muted-foreground group-hover:text-foreground shrink-0 transition-colors [&_svg]:size-4";

const RowText = ({ install }: { install: GuideInstall }) => (
  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
    <span className="text-foreground font-medium">{install.title}</span>
    <span className="text-muted-foreground leading-snug text-pretty">{install.blurb}</span>
  </span>
);

const CopyRow = ({
  install,
  label,
  value,
}: {
  install: GuideInstall;
  label: string;
  value: string;
}) => {
  const { copied, copy } = useCopy(label, value);

  return (
    <ButtonPrimitive className={rowClassName} onClick={copy}>
      <RowText install={install} />
      <span className={hintClassName}>
        <CopyStateIcon copied={copied} className="block size-4 text-current" />
        <span className="sr-only" aria-live="polite">
          {copied ? "Copied" : label}
        </span>
      </span>
    </ButtonPrimitive>
  );
};

/** One install as a row of the aside: the whole row opens the listing or copies. */
export const InstallRow = ({ install }: { install: GuideInstall }) => {
  if (install.link !== undefined) {
    return (
      <a href={install.link.href} target="_blank" rel="noreferrer" className={rowClassName}>
        <RowText install={install} />
        <span className={hintClassName}>
          <ArrowUpRightIcon aria-hidden="true" />
          <span className="sr-only">{install.link.label}</span>
        </span>
      </a>
    );
  }

  if (install.code === undefined) {
    return null;
  }

  return (
    <CopyRow
      install={install}
      label={install.copyLabel ?? `Copy ${install.code.label ?? "it"}`}
      value={install.code.text}
    />
  );
};
