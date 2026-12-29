"use client";

import { useEffect, useId, useImperativeHandle, useMemo, useReducer, useRef } from "react";
import { Button } from "@base-ui/react/button";
import { Toggle } from "@base-ui/react/toggle";
import { ToggleGroup } from "@base-ui/react/toggle-group";
import { useMotionValueEvent, useReducedMotion } from "motion/react";
import type { ComponentProps, PointerEvent, Ref } from "react";
import { cn } from "cn";

import { Evidence, passagesOf } from "./evidence";
import { Eye } from "./eye";
import { Words } from "./insight-text";
import { shade } from "./palette";
import { planReading } from "./reading";
import type { InsightClaim } from "./reading";
import { ReadingLight } from "./reading-light";
import { useCardLayout } from "./use-boxes";
import { centerOf, useGaze } from "./use-gaze";
import { useReading } from "./use-reading";
import type { ReadingPhase } from "./use-reading";

export type { InsightClaim } from "./reading";

const FONT_HREF =
  "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap";

const UNITS = 20;
const EMPTY_SELECTION: string[] = [];

export interface InsightCardActions {
  read: () => void;
  /** Reads only if the card is asleep. */
  wake: () => void;
  sleep: () => void;
  /** Points at a claim. A real pointer or focus always wins over it. */
  show: (claim: number | null) => void;
  /** Whether a pointer or the keyboard focus rests on a claim. */
  isInspecting: () => boolean;
}

interface Selection {
  hovered: number | null;
  focused: number | null;
  pinned: number | null;
  shown: number | null;
}

const NOTHING: Selection = { focused: null, hovered: null, pinned: null, shown: null };

const mergeSelection = (current: Selection, next: Partial<Selection>) => ({ ...current, ...next });

interface InsightCardProps {
  headline: string;
  summary: string;
  claims: readonly InsightClaim[];
  /** The word beside the eye. */
  label?: string;
  summaryLabel?: string;
  /** What the card does when it mounts. */
  defaultPhase?: ReadingPhase;
  /** Start reading as soon as the card mounts. */
  autoRead?: boolean;
  /** Card width in pixels. It shrinks to fit narrow viewports. */
  size?: number;
  /** Hue of the whole palette, in degrees. */
  hue?: number;
  /** Seconds the eye takes to read the card. */
  readTime?: number;
  /** Strength of the reading light, 0 to 1. */
  light?: number;
  actionsRef?: Ref<InsightCardActions>;
  onRead?: () => void;
  onClaimChange?: (claim: number | null) => void;
}

export const InsightCard = ({
  headline,
  summary,
  claims,
  label = "Insight",
  summaryLabel = "Summary",
  defaultPhase = "read",
  autoRead = false,
  size = 440,
  hue = 300,
  readTime = 5,
  light = 0.8,
  actionsRef,
  onRead,
  onClaimChange,
  className,
  style,
  ...props
}: InsightCardProps & Omit<ComponentProps<"article">, keyof InsightCardProps>) => {
  const reduced = useReducedMotion() ?? false;
  const headlineId = useId();
  const evidenceId = useId();
  const wordRef = useRef(-1);
  const plan = useMemo(() => planReading(headline, summary, claims), [claims, headline, summary]);
  const [selection, select] = useReducer(mergeSelection, NOTHING);
  const { layout, ref: cardRef } = useCardLayout();

  const reading = useReading({
    initial: reduced ? "read" : defaultPhase,
    onRead,
    readTime,
    reduced,
  });

  const { phase, start } = reading;
  const isSettled = phase === "read";
  const chosen = selection.hovered ?? selection.focused ?? selection.shown ?? selection.pinned;
  const active = isSettled ? chosen : null;
  const gaze = useGaze({ isOpen: phase !== "asleep", layout, reduced });
  const { focus, lookAt, moveHead } = gaze;

  useMotionValueEvent(reading.clock, "change", (now) => {
    if (phase !== "reading") {
      return;
    }

    const index = plan.words.findLastIndex((word) => word.from <= now);
    const box = layout.words[index];

    if (!box || index === wordRef.current) {
      return;
    }

    const point = centerOf(box);

    moveHead(point, false);
    lookAt(point);
    wordRef.current = index;
  });

  useEffect(() => {
    if (phase === "reading") {
      const [first] = layout.words;

      if (first && layout.eye && wordRef.current === -1) {
        moveHead(centerOf(layout.eye), true);
        lookAt(centerOf(first));
      }
    } else {
      wordRef.current = -1;
    }

    if (phase === "asleep") {
      lookAt(null);
    }
  }, [layout, lookAt, moveHead, phase]);

  useEffect(() => {
    if (!isSettled) {
      focus.set(1);

      return;
    }

    if (active === null) {
      focus.set(1);
      lookAt(null);

      return;
    }

    const [passage] = passagesOf(active, plan.summary, layout);
    const dot = layout.dots[active];

    focus.set(passage ? 1.22 : 0.72);

    if (passage) {
      lookAt(centerOf(passage));
    } else if (dot) {
      lookAt(centerOf(dot));
    }
  }, [active, focus, isSettled, layout, lookAt, plan.summary]);

  useEffect(() => {
    onClaimChange?.(active);
  }, [active, onClaimChange]);

  useEffect(() => {
    if (autoRead) {
      start();
    }
  }, [autoRead, start]);

  useImperativeHandle(actionsRef, () => ({
    isInspecting: () => selection.hovered !== null || selection.focused !== null,
    read: () => {
      select(NOTHING);
      start();
    },
    show: (claim) => {
      select({ shown: claim });
    },
    sleep: () => {
      select(NOTHING);
      reading.sleep();
    },
    wake: () => {
      if (phase === "asleep") {
        start();
      }
    },
  }));

  const handlePress = () => {
    if (phase === "reading") {
      reading.skip();
    } else {
      select(NOTHING);
      start();
    }
  };

  const followPointer = (event: PointerEvent<HTMLElement>) => {
    if (isSettled && active === null && event.pointerType === "mouse") {
      const origin = event.currentTarget.getBoundingClientRect();

      lookAt({ x: event.clientX - origin.left, y: event.clientY - origin.top });
    }
  };

  const wordProps = { clock: reading.clock, hue, isSettled };
  const outline = { outlineColor: shade(hue, "text") };

  return (
    <article
      data-slot="insight-card"
      data-phase={phase}
      aria-labelledby={headlineId}
      className={cn(
        "relative w-[20em] overflow-hidden rounded-[0.875em] border font-[Inter,ui-sans-serif,system-ui,sans-serif] antialiased",
        className,
      )}
      {...props}
      ref={cardRef}
      style={{
        backgroundColor: shade(hue, "surface"),
        borderColor: shade(hue, "border"),
        fontSize: `calc(min(${size}px, 100vw - 2rem) / ${UNITS})`,
        ...style,
      }}
      onPointerLeave={() => {
        if (isSettled && active === null) {
          lookAt(null);
        }
      }}
      onPointerMove={followPointer}
    >
      <link rel="stylesheet" href={FONT_HREF} precedence="default" />

      <header
        className="relative flex items-center gap-[0.75em] border-b px-[1.25em] py-[0.5em]"
        style={{ backgroundColor: shade(hue, "header"), borderColor: shade(hue, "border", 0.3) }}
      >
        <Button
          aria-label={phase === "reading" ? "Skip reading" : "Read the card again"}
          className="-ms-[0.1em] size-[1.5em] shrink-0 cursor-pointer rounded-full outline-0 outline-offset-4 transition-transform duration-200 ease-out hover:scale-108 focus-visible:outline-2 active:scale-94"
          data-eye
          style={{ color: shade(hue, "accent"), ...outline }}
          onClick={handlePress}
        >
          <Eye focus={gaze.focus} lookX={gaze.lookX} lookY={gaze.lookY} open={gaze.lid} />
        </Button>
        <span
          className="min-w-0 truncate text-[0.75em] font-medium tracking-[0.1em] uppercase"
          style={{ color: shade(hue, "accent", 0.85) }}
        >
          {label}
        </span>
      </header>

      <ReadingLight
        headX={gaze.headX}
        headY={gaze.headY}
        hue={hue}
        isOn={phase === "reading"}
        layout={layout}
        strength={light}
      />
      <Evidence claim={active} hue={hue} layout={layout} reduced={reduced} words={plan.summary} />

      <div className="relative p-[1.25em]">
        <h2
          id={headlineId}
          data-flow
          className="mb-[0.889em] text-[1.125em] leading-[1.375] font-semibold tracking-[-0.025em] break-words"
        >
          <Words {...wordProps} rest="title" words={plan.headline} />
        </h2>

        <p
          className={cn(
            "mb-[0.4em] text-[0.625em] leading-[1.5] font-medium tracking-[0.08em] uppercase transition-opacity duration-500",
            phase === "asleep" && "opacity-55",
          )}
          style={{ color: shade(hue, "muted") }}
        >
          {summaryLabel}
        </p>
        <p
          id={evidenceId}
          data-flow
          data-slot="insight-card-summary"
          className="mb-[1.25em] text-[0.8125em] leading-[1.5] break-words"
          onPointerLeave={() => {
            select({ hovered: null });
          }}
          onPointerOver={(event) => {
            const word =
              event.target instanceof Element
                ? event.target.closest<HTMLElement>("[data-word]")
                : null;

            if (word !== null && event.pointerType === "mouse") {
              const id = Number(word.dataset.word);
              const [claim] = plan.words[id]?.claims ?? [];

              select({ hovered: claim ?? null });
            }
          }}
        >
          <Words {...wordProps} active={active} rest="text" words={plan.summary} />
        </p>

        <ToggleGroup
          aria-label="Claims"
          className="-my-[0.3125em]"
          data-slot="insight-card-claims"
          orientation="vertical"
          value={selection.pinned === null ? EMPTY_SELECTION : [String(selection.pinned)]}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              select(NOTHING);
            }
          }}
          onValueChange={([value]) => {
            select({
              hovered: null,
              shown: null,
              pinned: value === undefined ? null : Number(value),
            });
          }}
        >
          {claims.map(({ evidence = [], text }, index) => {
            const isSupported = plan.supported[index] ?? false;
            const isActive = active === index;

            return (
              <Toggle
                key={text}
                value={String(index)}
                aria-describedby={`${evidenceId}-${index}`}
                data-active={isActive ? "" : undefined}
                className="flex w-full cursor-pointer items-start gap-[0.923em] rounded-[0.4em] py-[0.385em] text-start text-[0.8125em] leading-[1.5] outline-0 outline-offset-2 focus-visible:outline-2"
                style={outline}
                onBlur={() => {
                  select({ focused: null });
                }}
                onFocus={(event) => {
                  if (event.currentTarget.matches(":focus-visible")) {
                    select({ focused: index });
                  }
                }}
                onPointerEnter={(event) => {
                  if (event.pointerType === "mouse") {
                    select({ hovered: index });
                  }
                }}
                onPointerLeave={() => {
                  select({ hovered: null });
                }}
              >
                <span
                  aria-hidden
                  data-dot
                  className={cn(
                    "mt-[0.577em] size-[0.308em] shrink-0 rounded-full border transition-[scale,background-color,border-color] duration-250 ease-out",
                    isActive && "scale-175",
                  )}
                  style={{
                    backgroundColor: isSupported
                      ? shade(hue, isActive ? "title" : "muted")
                      : "transparent",
                    borderColor: shade(hue, isActive ? "title" : "muted"),
                  }}
                />
                <span
                  className={cn(
                    "min-w-0 flex-1 break-words transition-opacity duration-250 ease-out",
                    active !== null && !isActive && "opacity-50",
                  )}
                >
                  <Words
                    {...wordProps}
                    rest="text"
                    tone={isActive ? "lit" : "plain"}
                    words={plan.claims[index] ?? []}
                  />
                </span>
                <span hidden id={`${evidenceId}-${index}`}>
                  {isSupported
                    ? `Backed by: ${evidence.join("; ")}`
                    : "Nothing in the summary backs this"}
                </span>
              </Toggle>
            );
          })}
        </ToggleGroup>
      </div>
    </article>
  );
};
