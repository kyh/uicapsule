"use client";

import { useCallback, useEffect, useImperativeHandle, useReducer, useRef } from "react";
import { Popover } from "@base-ui/react/popover";
import { Check } from "lucide-react";
import type { ComponentProps, Ref } from "react";
import { cn } from "cn";

import { NoteCard } from "./note-card";
import { noteReducer } from "./note-state";
import type { AnnotationReply } from "./note-state";
import { SEVERITY } from "./severity";
import type { AnnotationKind, SeverityLight } from "./severity";
import { useHold } from "./use-hold";
import { useUnfold } from "./use-unfold";

export type { AnnotationReply } from "./note-state";

export type { AnnotationKind, AnnotationSeverity } from "./severity";

const FONT_HREF = "https://fonts.googleapis.com/css2?family=Outfit:wght@400;500;600&display=swap";
const UNITS = 20;
const SETTLE_MS = 750;
const NO_REPLIES: readonly AnnotationReply[] = [];

export interface AnnotationCardActions {
  open: () => void;
  close: () => void;
  expand: (expanded: boolean) => void;
  type: (draft: string) => void;
  send: () => void;
  press: () => void;
  release: () => void;
}

interface AnnotationCardProps {
  title: string;
  children: string;
  author: string;
  date: string;
  /** What the note is about. Sets the light until the note is resolved. */
  kind?: AnnotationKind;
  /** Where the pin sits, in percent of the positioned parent. */
  x?: number;
  y?: number;
  replies?: readonly AnnotationReply[];
  /** Name put on replies sent from the card. */
  replyAs?: string;
  defaultOpen?: boolean;
  defaultResolved?: boolean;
  /** Card width in pixels. It shrinks to fit narrow viewports. */
  size?: number;
  /** Opacity of the light falling from the top edge, 0 to 1. */
  glow?: number;
  /** Seconds the resolve button has to be held. */
  holdTime?: number;
  /** Seconds the pin takes to unfold into the card. */
  unfoldTime?: number;
  bounce?: number;
  /** Rings around the pin while it waits. */
  pulse?: boolean;
  actionsRef?: Ref<AnnotationCardActions>;
  onOpenChange?: (open: boolean) => void;
  onKindChange?: (kind: AnnotationKind) => void;
  onReply?: (text: string) => void;
  onResolvedChange?: (resolved: boolean) => void;
}

interface PinMarkProps {
  isWaiting: boolean;
  resolved: boolean;
  severity: SeverityLight;
}

const PinMark = ({ isWaiting, resolved, severity }: PinMarkProps) => (
  <>
    {isWaiting && (
      <span
        aria-hidden
        className="absolute inset-0 animate-ping rounded-full opacity-40 [animation-duration:2.4s] motion-reduce:hidden"
        style={{ background: severity.tint }}
      />
    )}
    <span
      aria-hidden
      className="absolute inset-0 rounded-full shadow-[0_4px_14px_rgba(0,0,0,0.5)] transition-transform duration-200 ease-out hover:scale-112"
      style={{ background: severity.light }}
    >
      <span className="absolute inset-0 flex items-center justify-center rounded-full ring-2 ring-white/85 ring-inset">
        {resolved ? (
          <Check className="size-[1em]" strokeWidth={3} />
        ) : (
          <span className="size-[0.4em] rounded-full bg-white" />
        )}
      </span>
    </span>
  </>
);

export const AnnotationCard = ({
  title,
  children,
  author,
  date,
  kind: initialKind = "bug",
  x = 50,
  y = 50,
  replies = NO_REPLIES,
  replyAs = "You",
  defaultOpen = false,
  defaultResolved = false,
  size = 400,
  glow = 0.6,
  holdTime = 1.1,
  unfoldTime = 0.6,
  bounce = 0.12,
  pulse = true,
  actionsRef,
  onOpenChange,
  onKindChange,
  onReply,
  onResolvedChange,
  className,
  style,
  ...props
}: AnnotationCardProps & Omit<ComponentProps<"div">, keyof AnnotationCardProps>) => {
  const [state, dispatch] = useReducer(noteReducer, {
    draft: "",
    expanded: false,
    kind: initialKind,
    open: defaultOpen,
    replies,
    resolved: defaultResolved,
    sent: 0,
    settling: false,
  });

  const { draft, kind, open, resolved, settling } = state;
  const rootRef = useRef<HTMLDivElement>(null);
  const popoverRef = useRef<Popover.Root.Actions>(null);
  const byHandRef = useRef(false);
  const severity = SEVERITY[resolved ? "resolved" : kind];

  const setResolved = useCallback(
    (next: boolean) => {
      dispatch({ type: next ? "resolve" : "reopen" });
      onResolvedChange?.(next);
    },
    [onResolvedChange],
  );

  const send = () => {
    const text = draft.trim();

    if (text !== "") {
      dispatch({ author: replyAs, type: "send" });
      onReply?.(text);
    }
  };

  const hold = useHold({
    done: resolved,
    holdTime,
    onHeld: () => {
      setResolved(true);
    },
  });

  const unfold = useUnfold({
    bounce,
    duration: unfoldTime,
    onFolded: () => {
      dispatch({ type: "folded" });
      popoverRef.current?.unmount();
    },
    open,
  });

  useEffect(() => {
    if (!settling || !open) {
      return () => null;
    }

    const timer = window.setTimeout(() => {
      popoverRef.current?.close();
    }, SETTLE_MS);

    return () => {
      window.clearTimeout(timer);
    };
  }, [open, settling]);

  useImperativeHandle(actionsRef, () => ({
    close: () => {
      byHandRef.current = false;
      popoverRef.current?.close();
    },
    expand: (next) => {
      dispatch({ expanded: next, type: "expand" });
    },
    open: () => {
      byHandRef.current = false;
      dispatch({ type: "open" });
      onOpenChange?.(true);
    },
    press: hold.press,
    release: hold.release,
    send,
    type: (next) => {
      dispatch({ draft: next, type: "draft" });
    },
  }));

  const fontSize = `calc(min(${size}px, 100vw - 2rem) / ${UNITS})`;

  return (
    <div
      data-slot="annotation-card"
      data-open={open ? "" : undefined}
      data-resolved={resolved ? "" : undefined}
      className={cn(
        "absolute z-10 size-0 font-[Outfit,ui-sans-serif,system-ui,sans-serif] text-white antialiased data-open:z-20",
        className,
      )}
      {...props}
      ref={rootRef}
      style={{ left: `${x}%`, top: `${y}%`, ...style }}
    >
      <link rel="stylesheet" href={FONT_HREF} precedence="default" />
      <Popover.Root
        actionsRef={popoverRef}
        open={open}
        onOpenChange={(next, details) => {
          if (next) {
            byHandRef.current = true;
          } else {
            details.preventUnmountOnClose();
            hold.release();
          }

          dispatch({ type: next ? "open" : "close" });
          onOpenChange?.(next);
        }}
      >
        <Popover.Trigger
          ref={unfold.pinRef}
          data-slot="annotation-card-pin"
          aria-label={`${severity.label}: ${title}`}
          style={{ fontSize, transitionDelay: open ? "0s" : `${unfoldTime * 0.8}s` }}
          className="absolute size-[1.75em] -translate-1/2 cursor-pointer rounded-full outline-0 outline-offset-4 outline-[#3b82f6] transition-opacity duration-100 before:absolute before:-inset-[0.5em] before:rounded-full focus-visible:outline-2 data-popup-open:opacity-0"
        >
          <PinMark
            isWaiting={pulse && !resolved && !open}
            resolved={resolved}
            severity={severity}
          />
        </Popover.Trigger>

        <Popover.Portal container={rootRef}>
          <Popover.Positioner
            ref={unfold.positionerRef}
            align="start"
            collisionAvoidance={{ align: "shift", side: "shift" }}
            collisionPadding={16}
            side="right"
            sideOffset={({ anchor }) => -anchor.width}
            className="data-closed:pointer-events-none"
          >
            <NoteCard
              author={author}
              container={rootRef}
              date={date}
              dispatch={dispatch}
              excerpt={children}
              focusByHand={() => byHandRef.current}
              fontSize={fontSize}
              glow={glow}
              hold={hold}
              state={state}
              title={title}
              unfold={unfold}
              onKindChange={onKindChange}
              onReopen={() => {
                setResolved(false);
              }}
              onSend={send}
            />
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    </div>
  );
};
