"use client";

import { useState } from "react";

import type { Generation } from "../lib/use-generation";
import { useGenerationSummary } from "../lib/use-generation";
import { Button } from "../tablecn/components/ui/button";
import { Kbd } from "../tablecn/components/ui/kbd";

const RING_LENGTH = 2 * Math.PI * 6;

const ProgressRing = ({ progress }: { progress: number }) => (
  <svg viewBox="0 0 16 16" aria-hidden="true" className="size-4 -rotate-90">
    <circle cx="8" cy="8" r="6" fill="none" strokeWidth="2" className="stroke-(--border)" />
    <circle
      cx="8"
      cy="8"
      r="6"
      fill="none"
      strokeWidth="2"
      strokeLinecap="round"
      strokeDasharray={RING_LENGTH}
      strokeDashoffset={RING_LENGTH * (1 - progress)}
      className="stroke-(--generated) transition-[stroke-dashoffset] duration-300 ease-out"
    />
  </svg>
);

const getLabel = (running: number, proposed: number, failed: number) => {
  if (running > 0) {
    return `Generating ${running} ${running === 1 ? "cell" : "cells"}`;
  }

  if (proposed > 0) {
    return `${proposed} ${proposed === 1 ? "suggestion" : "suggestions"}`;
  }

  return `${failed} failed`;
};

interface ReviewBarProps {
  generation: Generation;
  /** Runs after a button is used, to hand focus back before the bar hides. */
  onAction: () => void;
}

export const ReviewBar = ({ generation, onAction }: ReviewBarProps) => {
  const { store } = generation;
  const summary = useGenerationSummary(store);
  const { failed, proposed } = summary;
  const running = summary.queued + summary.generating;
  const total = running + proposed + failed;
  const isOpen = total > 0;
  const [shown, setShown] = useState({ failed, proposed, running });

  if (
    isOpen &&
    (shown.failed !== failed || shown.proposed !== proposed || shown.running !== running)
  ) {
    setShown({ failed, proposed, running });
  }

  const done = shown.proposed + shown.failed;
  const all = done > 1 ? " all" : "";

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-22 z-40 flex justify-center px-3 sm:bottom-12">
      <div
        data-slot="spreadsheet-review-bar"
        data-grid-popover=""
        data-open={isOpen ? "" : undefined}
        role="toolbar"
        aria-label="Review suggestions"
        className="spreadsheet-review pointer-events-auto flex max-w-full items-center gap-1 rounded-xl bg-(--popover) p-1 text-sm text-(--popover-foreground) shadow-lg ring-1 ring-(--foreground)/10"
      >
        <span className="flex items-center gap-2 px-2 whitespace-nowrap tabular-nums">
          {shown.running > 0 && <ProgressRing progress={done / (done + shown.running)} />}
          {getLabel(shown.running, shown.proposed, shown.failed)}
        </span>
        {shown.running > 0 ? (
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              generation.stop();
              onAction();
            }}
          >
            Stop
          </Button>
        ) : (
          <>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                generation.reject(store.keys("proposed", "failed"));
                onAction();
              }}
            >
              {shown.proposed > 0 ? `Reject${all}` : "Dismiss"}
            </Button>
            {shown.proposed > 0 ? (
              <Button
                size="sm"
                onClick={() => {
                  generation.accept(store.keys("proposed"));
                  onAction();
                }}
              >
                {`Accept${all}`}
              </Button>
            ) : (
              <Button
                size="sm"
                onClick={() => {
                  generation.retry(store.keys("failed"));
                  onAction();
                }}
              >
                Try again
              </Button>
            )}
            {shown.proposed > 0 && (
              <span className="hidden items-center gap-1.5 px-2 text-xs whitespace-nowrap text-(--muted-foreground) md:flex">
                <Kbd>↵</Kbd> accept <Kbd>⌫</Kbd> reject
              </span>
            )}
          </>
        )}
      </div>
    </div>
  );
};
