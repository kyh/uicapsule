"use client";

import { useEffect, useState } from "react";
import { ArrowUpRightIcon, CheckIcon, CopyIcon } from "lucide-react";
import { Button, buttonVariants } from "@repo/ui/components/button";
import { toast } from "@repo/ui/components/toast";

import type { GuideInstall } from "#/lib/agent/site-pages.ts";
import { noop } from "@tanstack/react-query";

type Variant = "default" | "outline";

const CopyActionButton = ({
  label,
  value,
  variant,
}: {
  label: string;
  value: string;
  variant: Variant;
}) => {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) {
      return noop;
    }

    const timeout = setTimeout(() => {
      setCopied(false);
    }, 2000);

    return () => {
      clearTimeout(timeout);
    };
  }, [copied]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
    } catch (error) {
      console.error(`Failed to copy "${label}":`, error);
      toast.error("Couldn't copy to the clipboard.");

      return;
    }

    setCopied(true);
  };

  return (
    <Button
      size="lg"
      variant={variant}
      className="px-4"
      onClick={() => {
        void copy();
      }}
    >
      {copied ? <CheckIcon aria-hidden="true" /> : <CopyIcon aria-hidden="true" />}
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
        className={buttonVariants({ className: "px-4", size: "lg" })}
      >
        {install.link.label}
        <ArrowUpRightIcon aria-hidden="true" />
      </a>
    );
  }

  if (install.code === undefined || install.copyLabel === undefined) {
    return null;
  }

  return <CopyActionButton label={install.copyLabel} value={install.code.text} variant="outline" />;
};
