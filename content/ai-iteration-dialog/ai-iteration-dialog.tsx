"use client";

import { useImperativeHandle, useRef } from "react";
import type { ComponentProps, ReactNode, RefObject } from "react";
import { ScrollArea } from "@base-ui/react/scroll-area";
import { MotionConfig, useMotionValue } from "motion/react";
import { cn } from "cn";

import { ArtifactCard } from "./artifact-card";
import { IterationComposer } from "./iteration-composer";
import { IterationHeader } from "./iteration-header";
import { IterationSuggestions, SUGGESTIONS } from "./iteration-suggestions";
import type { IterationSuggestion } from "./iteration-suggestions";
import { IterationTurn } from "./iteration-turn";
import type { Iteration, OpeningIteration } from "./thread-state";
import { useFollowScroll } from "./use-follow-scroll";
import { useIterationThread } from "./use-iteration-thread";
import type { IterationThreadOptions } from "./use-iteration-thread";
import { DASHBOARD } from "./wireframe";
import type { BlockKind } from "./wireframe";

export type { IterationRequest, IterationResult } from "./draft-iteration";

export type { IterationSuggestion } from "./iteration-suggestions";

export type { OpeningIteration } from "./thread-state";

export type { BlockKind, Wireframe, WireframeBlock } from "./wireframe";

export interface AiIterationDialogActions {
  isBusy: () => boolean;
  /** Springs the timeline to a version. */
  select: (version: number) => void;
  send: (prompt: string) => void;
  /** Replaces the text in the composer. */
  type: (draft: string) => void;
}

export const OPENING: OpeningIteration = {
  prompt:
    "Create a modern dashboard layout for a fintech app. I need a sidebar, a main header with search, and a grid area for financial widgets. Make it dark mode.",
  repliedAt: "10:43 AM",
  reply:
    "I've generated a dark mode fintech dashboard layout with a sidebar, header, and widget grid. Let me know if you want to adjust the proportions or styling.",
  sentAt: "10:42 AM",
  wireframe: DASHBOARD,
};

const ELEMENT_NAMES: Record<BlockKind, string> = {
  bar: "header",
  bars: "bars",
  button: "button",
  chart: "chart",
  headline: "headline",
  image: "image",
  nav: "sidebar",
  text: "text",
  tile: "widget",
};

const defaultVersionLabel = (index: number) => `v2.${index + 1}`;

interface AiIterationDialogProps {
  /** Colour of the plan, the build scan line and the timeline playhead. */
  accent?: string;
  actionsRef?: RefObject<AiIterationDialogActions | null>;
  assistantAvatar?: ReactNode;
  assistantName?: string;
  /** Seconds a new wireframe takes to build. */
  buildDuration?: number;
  /** Line under the composer. */
  disclaimer?: string;
  hint?: string;
  onClose?: () => void;
  /** Answers a prompt with a plan, a reply and the next wireframe. May be async. */
  onIterate?: IterationThreadOptions["onIterate"];
  onVersionChange?: IterationThreadOptions["onVersionChange"];
  /** The exchange the thread opens with, read once at mount. */
  opening?: OpeningIteration;
  placeholder?: string;
  /** Seconds each line of the plan takes. */
  stepDuration?: number;
  suggestions?: IterationSuggestion[];
  /** How many suggestions float above the composer at once. */
  suggestionCount?: number;
  title?: string;
  userAvatar?: ReactNode;
  userName?: string;
  versionLabel?: (index: number) => string;
  /** Milliseconds between streamed words. */
  wordDelay?: number;
}

export const AiIterationDialog = ({
  accent = "#60a5fa",
  actionsRef,
  assistantAvatar,
  assistantName,
  buildDuration,
  className,
  disclaimer = "AI can make mistakes. Verify important generated code.",
  hint,
  onClose,
  onIterate,
  onVersionChange,
  opening = OPENING,
  placeholder,
  stepDuration,
  suggestionCount = 4,
  suggestions = SUGGESTIONS,
  title = "Design Iteration",
  userAvatar,
  userName,
  versionLabel = defaultVersionLabel,
  wordDelay,
  ...props
}: AiIterationDialogProps & Omit<ComponentProps<"section">, keyof AiIterationDialogProps>) => {
  const { contentRef, follow, viewportRef } = useFollowScroll();
  const composerRef = useRef<HTMLDivElement>(null);
  const still = useMotionValue(0);
  const built = useMotionValue(1);

  const thread = useIterationThread({
    buildDuration,
    onIterate,
    onVersionChange,
    opening,
    stepDuration,
    wordDelay,
  });

  const { busy, current, dispatch, head, progress, scrub: handleScrub, stop: handleStop } = thread;
  const { attachments, draft, iterations, selected, versions } = thread.state;

  const labels = versions.map((_, index) => versionLabel(index));
  const label = labels[selected] ?? "";
  const latest = versions.length - 1;

  const liveId = iterations.findLast(
    ({ version, phase }) => version !== null || phase === "building",
  )?.id;

  const recent = new Set(iterations.slice(-5).map(({ prompt }) => prompt));

  const select = (version: number) => {
    follow();
    thread.select(version);
  };

  const send = (prompt: string, names?: string[]) => {
    follow();
    thread.send(prompt, names);
  };

  const type = (next: string) => {
    dispatch({ draft: next, type: "edit" });
  };

  useImperativeHandle(actionsRef, () => ({ isBusy: () => busy, select, send, type }));

  const artifactFor = ({ base, id, phase, version, wireframe }: Iteration) => {
    if (wireframe === null || phase === "stopped") {
      return null;
    }

    if (id !== liveId) {
      return (
        <ArtifactCard
          accent={accent}
          build={null}
          current={wireframe}
          head={still}
          progress={built}
          versionLabel={versionLabel(version ?? 0)}
          versions={[wireframe]}
        />
      );
    }

    return (
      <ArtifactCard
        accent={accent}
        build={phase === "building" ? { from: versions[base] ?? null, to: wireframe } : null}
        current={current}
        head={head}
        progress={progress}
        versionLabel={label}
        versions={versions}
      />
    );
  };

  return (
    <MotionConfig reducedMotion="user">
      <section
        data-slot="ai-iteration-dialog"
        aria-label={title}
        className={cn(
          "@container relative flex h-[660px] max-h-full w-full max-w-[800px] flex-col overflow-hidden rounded-2xl border border-zinc-800/80 bg-[#050505] text-zinc-200 antialiased shadow-2xl",
          className,
        )}
        {...props}
      >
        <IterationHeader
          accent={accent}
          busy={busy}
          head={head}
          labels={labels}
          selected={selected}
          title={title}
          versions={versions}
          onClose={onClose}
          onScrub={handleScrub}
          onSelect={select}
        />

        <ScrollArea.Root className="relative min-h-0 flex-1">
          <ScrollArea.Viewport
            ref={viewportRef}
            className="h-full overscroll-contain mask-[linear-gradient(to_top,transparent,black_28px)] outline-0 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-zinc-600"
          >
            <ScrollArea.Content style={{ minWidth: 0 }}>
              <div ref={contentRef} className="space-y-7 px-4 pt-5 pb-6 @lg:px-5">
                {iterations.map((iteration) => (
                  <IterationTurn
                    key={iteration.id}
                    accent={accent}
                    artifact={artifactFor(iteration)}
                    assistantAvatar={assistantAvatar}
                    assistantName={assistantName}
                    basedOn={versionLabel(iteration.base)}
                    iteration={iteration}
                    userAvatar={userAvatar}
                    userName={userName}
                    onRetry={() => {
                      send(iteration.prompt, iteration.attachments);
                    }}
                  />
                ))}
              </div>
            </ScrollArea.Content>
          </ScrollArea.Viewport>
          <ScrollArea.Scrollbar className="m-1 flex w-1.5 justify-center rounded-full opacity-0 transition-opacity data-hovering:opacity-100">
            <ScrollArea.Thumb className="w-full rounded-full bg-zinc-700" />
          </ScrollArea.Scrollbar>
        </ScrollArea.Root>

        <div className="relative shrink-0 px-4 pb-4 @lg:px-5">
          <IterationSuggestions
            hidden={busy}
            suggestions={suggestions
              .filter(({ prompt }) => !recent.has(prompt))
              .slice(0, Math.max(suggestionCount, 0))}
            onPick={(prompt, viaKeyboard) => {
              send(prompt);

              if (viaKeyboard) {
                composerRef.current?.querySelector("textarea")?.focus();
              }
            }}
          />
          <IterationComposer
            ref={composerRef}
            attachments={attachments}
            basedOn={!busy && selected < latest ? label : undefined}
            busy={busy}
            draft={draft}
            hint={hint}
            mentions={[...new Set(current.blocks.map(({ kind }) => ELEMENT_NAMES[kind]))]}
            placeholder={placeholder}
            onAttach={(names) => {
              dispatch({ names, type: "attach" });
            }}
            onClearBase={() => {
              select(latest);
            }}
            onDetach={(name) => {
              dispatch({ name, type: "detach" });
            }}
            onDraftChange={type}
            onSend={() => {
              send(draft, attachments);
            }}
            onStop={handleStop}
          />
          <p className="mt-3 text-center text-[10px] text-zinc-500">{disclaimer}</p>
        </div>
        <output className="sr-only">
          {busy ? "Working on the next version" : `${label} is on screen`}
        </output>
      </section>
    </MotionConfig>
  );
};
