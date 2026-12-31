"use client";

import { ArrowUpRightIcon } from "lucide-react";
import { Button, ButtonPrimitive, buttonVariants } from "@repo/ui/components/button";
import { CopyStateIcon, useCopyToClipboard } from "@repo/ui/components/copy-button";
import { toast } from "@repo/ui/components/toast";

import type { GuideInstall } from "#/lib/agent/site-pages.ts";

const copyFailed = (label: string) => (error: Error) => {
  console.error(`Failed to copy "${label}":`, error);
  toast.error("Couldn’t copy to the clipboard.");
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

const narrowClassName =
  "max-[23rem]:gap-1 max-[23rem]:px-2.5 max-[23rem]:has-data-[icon=inline-end]:pr-2";

/** A link to an install's store listing. */
export const ListingButton = ({
  label,
  link,
}: {
  label: string;
  link: NonNullable<GuideInstall["link"]>;
}) => (
  <a
    href={link.href}
    target="_blank"
    rel="noreferrer"
    aria-label={link.label}
    className={buttonVariants({ className: narrowClassName, size: "lg" })}
  >
    <span className="cap-center">{label}</span>
    <ArrowUpRightIcon aria-hidden="true" data-icon="inline-end" />
  </a>
);

const CopyActionButton = ({
  action,
  label,
  value,
}: {
  action: string;
  label: string;
  value: string;
}) => {
  const { copied, copy } = useCopy(action, value, () => {
    toast.success("Copied. Paste it into your agent.");
  });

  return (
    <Button
      size="lg"
      variant="outline"
      aria-label={`${label}: ${action}`}
      className={narrowClassName}
      onClick={copy}
    >
      {label}
      <span aria-hidden="true" data-icon="inline-end" className="inline-flex">
        <CopyStateIcon copied={copied} className="size-3.5 text-current" />
      </span>
    </Button>
  );
};

/**
 * An install as a button in the header: its store listing, or a copy of its prompt. Listings are
 * the filled buttons, so the ones that install in a click lead.
 */
export const InstallButton = ({ install }: { install: GuideInstall }) => {
  if (install.headerLabel === undefined) {
    return null;
  }

  if (install.link !== undefined) {
    return <ListingButton label={install.headerLabel} link={install.link} />;
  }

  if (install.code === undefined || install.copyLabel === undefined) {
    return null;
  }

  return (
    <CopyActionButton
      action={install.copyLabel}
      label={install.headerLabel}
      value={install.code.text}
    />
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
