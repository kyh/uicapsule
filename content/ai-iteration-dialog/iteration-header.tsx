"use client";

import { useEffect, useState } from "react";
import type { ComponentProps } from "react";
import { Button } from "@base-ui/react/button";
import { Menu } from "@base-ui/react/menu";
import { Check, Copy, History, PanelsTopLeft, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import type { MotionValue } from "motion/react";
import { cn } from "cn";

import { iconButton, menuItem, menuPopup } from "./iteration-composer";
import { VersionScrubber, VersionTag } from "./version-scrubber";
import type { Wireframe } from "./wireframe";

const CopyButton = ({ wireframe }: { wireframe: Wireframe | undefined }) => {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) {
      return () => null;
    }

    const timer = setTimeout(() => {
      setCopied(false);
    }, 1600);

    return () => {
      clearTimeout(timer);
    };
  }, [copied]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(wireframe, null, 2));
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <Button
      aria-label={copied ? "Copied" : "Copy wireframe as JSON"}
      className={cn(iconButton, "@max-md:hidden")}
      onClick={() => {
        void copy();
      }}
    >
      {copied ? <Check className="size-4 text-emerald-500" /> : <Copy className="size-4" />}
    </Button>
  );
};

interface IterationHeaderProps {
  accent: string;
  busy: boolean;
  head: MotionValue<number>;
  labels: string[];
  onClose?: () => void;
  onScrub: (position: number) => void;
  onSelect: (version: number) => void;
  selected: number;
  title: string;
  versions: Wireframe[];
}

export const IterationHeader = ({
  accent,
  busy,
  className,
  head,
  labels,
  onClose,
  onScrub,
  onSelect,
  selected,
  title,
  versions,
  ...props
}: IterationHeaderProps & Omit<ComponentProps<"header">, keyof IterationHeaderProps>) => (
  <header
    data-slot="iteration-header"
    className={cn(
      "flex h-14 shrink-0 items-center gap-3 border-b border-zinc-800/60 px-4 @lg:px-5",
      className,
    )}
    {...props}
  >
    <span className="grid size-6 shrink-0 place-items-center rounded-md border border-zinc-800 bg-zinc-900 text-zinc-400">
      <PanelsTopLeft className="size-3.5" />
    </span>
    <h2 className="truncate text-sm font-medium text-zinc-300">{title}</h2>
    <VersionTag label={labels[selected] ?? ""} />
    <div className="flex min-w-14 flex-1">
      <AnimatePresence>
        {versions.length > 1 && (
          <motion.div
            className="min-w-0"
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ bounce: 0.2, type: "spring", visualDuration: 0.4 }}
          >
            <VersionScrubber
              accent={accent}
              disabled={busy}
              head={head}
              labels={labels}
              selected={selected}
              onRelease={onSelect}
              onScrub={onScrub}
              onStep={onSelect}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
    <div className="flex shrink-0 items-center gap-1 @lg:gap-2">
      <Menu.Root>
        <Menu.Trigger aria-label="Version history" disabled={busy} className={iconButton}>
          <History className="size-4" />
        </Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner align="end" sideOffset={6} className="z-50">
            <Menu.Popup className={menuPopup}>
              <Menu.RadioGroup
                value={selected}
                onValueChange={(value: number) => {
                  onSelect(value);
                }}
              >
                {versions.map(({ file }, index) => (
                  <Menu.RadioItem
                    key={labels[index]}
                    value={index}
                    closeOnClick
                    className={cn(menuItem, "pr-3")}
                  >
                    <span className="grid size-3 place-items-center">
                      <Menu.RadioItemIndicator>
                        <Check className="size-3" />
                      </Menu.RadioItemIndicator>
                    </span>
                    <span className="font-mono text-[11px] text-zinc-400">{labels[index]}</span>
                    <span>{file}</span>
                  </Menu.RadioItem>
                ))}
              </Menu.RadioGroup>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
      <CopyButton wireframe={versions[selected]} />
      {onClose && (
        <>
          <span aria-hidden className="h-4 w-px bg-zinc-800" />
          <Button aria-label="Close" className={iconButton} onClick={onClose}>
            <X className="size-4" />
          </Button>
        </>
      )}
    </div>
  </header>
);
