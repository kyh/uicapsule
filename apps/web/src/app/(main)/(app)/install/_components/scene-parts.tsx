"use client";

import { useEffect, useState } from "react";
import { LockIcon } from "lucide-react";
import { cn } from "@repo/ui/lib/utils";

import type { ReactNode } from "react";
import type { Beat } from "./demo-timeline.ts";

/** Every demo is drawn at this size, so the showcase keeps its shape as they change. */
export const STAGE_WIDTH = 720;
export const STAGE_HEIGHT = 450;

export const EASE_OUT = [0.22, 1, 0.36, 1] as const;

/** What a demo is handed: whether it plays, and where to say its loop came round. */
export interface SceneProps {
  onLoop: () => void;
  playing: boolean;
}

/** The part of a scene the pointer reads. */
export interface Pointer {
  cursor: string;
  cursorMs: number;
  pressed: boolean;
}

const target = (name: string) => `[data-target="${name}"]`;

export const restPointer: Pointer = { cursor: target("rest"), cursorMs: 0, pressed: false };

/** Glide to `name` over `ms`. */
export const move = (at: number, name: string, ms: number) =>
  ({ at, set: { cursor: target(name), cursorMs: ms } }) satisfies Beat<Pointer>;

/** How long a press is held before it lands. */
export const PRESS_MS = 110;

/** Dip at `at`, release `PRESS_MS` later: the scene changes on the release. */
export const press = (at: number) =>
  [
    { at, set: { pressed: true } },
    { at: at + PRESS_MS, set: { pressed: false } },
  ] satisfies Beat<Pointer>[];

const REST = { left: STAGE_WIDTH + 60, top: STAGE_HEIGHT + 60 };

/** Where the pointer waits: off the stage's bottom-right corner. */
export const Rest = () => <span className="absolute size-0" data-target="rest" style={REST} />;

const dotClassName = "shrink-0 bg-foreground/15 size-2.5 rounded-full";

/** A window in the site's own tokens, so it follows light and dark like the app it shows. */
export const Window = ({
  bar,
  children,
  className,
}: {
  bar: ReactNode;
  children: ReactNode;
  className?: string;
}) => (
  <div
    className={cn("bg-background absolute inset-0 overflow-hidden rounded-xl border", className)}
  >
    <div className="bg-muted relative flex h-9 items-center gap-2 border-b px-3.5">
      <span className={dotClassName} />
      <span className={dotClassName} />
      <span className={dotClassName} />
      {bar}
    </div>
    <div className="absolute inset-x-0 top-9 bottom-0">{children}</div>
  </div>
);

export const AddressBar = ({ url }: { url: string }) => (
  <span className="bg-background text-muted-foreground absolute top-1.5 left-1/2 flex h-6 w-72 -translate-x-1/2 items-center justify-center gap-1.5 rounded-md border text-xs">
    <LockIcon className="size-3 shrink-0" strokeWidth={2} />
    <span className="cap-center">{url}</span>
  </span>
);

export const WindowTitle = ({ children }: { children: ReactNode }) => (
  <span className="text-muted-foreground absolute inset-x-0 text-center text-xs">{children}</span>
);

/**
 * Keeps the end of a growing column in view: the content slides up by however much it overflows
 * its viewport, the way a transcript follows its last line.
 */
export const useFollow = () => {
  const [viewport, setViewport] = useState<HTMLDivElement | null>(null);
  const [content, setContent] = useState<HTMLDivElement | null>(null);
  const [offset, setOffset] = useState(0);

  useEffect(() => {
    if (viewport === null || content === null) {
      return () => {
        setOffset(0);
      };
    }

    const observer = new ResizeObserver(() => {
      setOffset(Math.min(0, viewport.clientHeight - content.offsetHeight));
    });

    observer.observe(viewport);
    observer.observe(content);

    return () => {
      observer.disconnect();
    };
  }, [content, viewport]);

  return { offset, setContent, setViewport };
};
