"use client";

import { RiClaudeFill, RiOpenaiFill } from "@remixicon/react";
import { cn } from "cn";
import { ArrowUpRightIcon } from "lucide-react";
import { Button, buttonVariants } from "@repo/ui/components/button";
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
  "[--icon:--spacing(4.5)] max-[27rem]:gap-1 max-[27rem]:[--icon:--spacing(4)] max-[27rem]:[--px:--spacing(1)]";

const brands = {
  chatgpt: { className: "", icon: RiOpenaiFill },
  claude: {
    className:
      "bg-[#d97757] text-[#141413] shadow-(--surface-claude) hover:bg-[color-mix(in_oklab,#d97757,white_12%)]",
    icon: RiClaudeFill,
  },
};

/** A link to an install's store listing, in the store's own colors when it names a brand. */
export const ListingButton = ({
  brand,
  label,
  link,
}: {
  brand: GuideInstall["brand"];
  label: string;
  link: NonNullable<GuideInstall["link"]>;
}) => {
  const branding = brand === undefined ? undefined : brands[brand];

  return (
    <a
      href={link.href}
      target="_blank"
      rel="noreferrer"
      aria-label={link.label}
      className={cn(
        buttonVariants({ size: "lg" }),
        branding && [narrowClassName, branding.className],
      )}
    >
      {branding && (
        <branding.icon aria-hidden="true" data-icon="inline-start" className="size-(--icon)" />
      )}
      <span className="cap-center">{label}</span>
      {!branding && <ArrowUpRightIcon aria-hidden="true" data-icon="inline-end" />}
    </a>
  );
};

const CopyActionButton = ({
  label,
  narrowLabel = label,
  value,
}: {
  label: string;
  narrowLabel?: string;
  value: string;
}) => {
  const { copied, copy } = useCopy(label, value, () => {
    toast.success("Copied. Paste it into your agent.");
  });

  return (
    <Button
      size="lg"
      variant="outline"
      aria-label={label}
      className={narrowClassName}
      onClick={copy}
    >
      <span
        aria-hidden="true"
        data-icon="inline-start"
        className="grid size-(--icon) place-items-center"
      >
        <CopyStateIcon copied={copied} className="size-4 text-current" />
      </span>
      <span className="cap-center max-[23rem]:hidden">{label}</span>
      <span className="cap-center min-[23rem]:hidden">{narrowLabel}</span>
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
    return <ListingButton brand={install.brand} label={install.headerLabel} link={install.link} />;
  }

  if (install.code === undefined) {
    return null;
  }

  return (
    <CopyActionButton
      label={install.headerLabel}
      narrowLabel={install.narrowHeaderLabel}
      value={install.code.text}
    />
  );
};
