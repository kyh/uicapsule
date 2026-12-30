import { useId, useRef } from "react";
import { Popover } from "@base-ui/react/popover";
import { AnimatePresence, motion, useTransform } from "motion/react";
import type { Dispatch, RefObject } from "react";

import { KindMenu, ReplyField, ResolveButton } from "./card-actions";
import { Avatar, CardLight } from "./card-light";
import { Excerpt, initialsOf, Thread } from "./note-body";
import type { NoteAction, NoteState } from "./note-state";
import { SEVERITY } from "./severity";
import type { AnnotationKind } from "./severity";
import type { useHold } from "./use-hold";
import type { useUnfold } from "./use-unfold";

interface NoteCardProps {
  author: string;
  container: RefObject<HTMLElement | null>;
  date: string;
  dispatch: Dispatch<NoteAction>;
  excerpt: string;
  focusByHand: () => boolean;
  fontSize: string;
  glow: number;
  hold: ReturnType<typeof useHold>;
  state: NoteState;
  title: string;
  unfold: ReturnType<typeof useUnfold>;
  onKindChange?: (kind: AnnotationKind) => void;
  onReopen: () => void;
  onSend: () => void;
}

const FLOOR_GLOW = "0 1.4em 3em -0.9em";

export const NoteCard = ({
  author,
  container,
  date,
  dispatch,
  excerpt,
  focusByHand,
  fontSize,
  glow,
  hold,
  state,
  title,
  unfold,
  onKindChange,
  onReopen,
  onSend,
}: NoteCardProps) => {
  const { draft, expanded, kind, replies, resolved } = state;
  const titleId = useId();
  const threadId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const lightOut = useTransform(hold.progress, (value) => 1 - value);
  const severity = SEVERITY[resolved ? "resolved" : kind];

  return (
    <Popover.Popup
      aria-labelledby={titleId}
      initialFocus={focusByHand}
      finalFocus={focusByHand}
      data-slot="annotation-card-popup"
      className="group/card w-[20em] outline-0"
      render={
        <motion.article style={{ fontSize, opacity: unfold.opacity, x: unfold.x, y: unfold.y }} />
      }
    >
      <motion.div aria-hidden className="absolute inset-0" style={{ opacity: unfold.lift }}>
        <div className="absolute inset-0 rounded-[1em] shadow-[0_4px_20px_rgba(0,0,0,0.4),0_24px_60px_rgba(2,0,10,0.55)]" />
        <motion.div
          className="absolute inset-0 rounded-[1em] transition-shadow duration-300"
          style={{ boxShadow: `${FLOOR_GLOW} ${SEVERITY[kind].glow}`, opacity: lightOut }}
        />
        <motion.div
          className="absolute inset-0 rounded-[1em]"
          style={{
            boxShadow: `${FLOOR_GLOW} ${SEVERITY.resolved.glow}`,
            opacity: hold.progress,
          }}
        />
      </motion.div>

      <motion.div
        ref={unfold.cardRef}
        className="relative overflow-hidden rounded-[1em] border border-[#1f1635] bg-[#0e081f] transition-[border-color] duration-200 group-hover/card:border-white/10"
        style={{ clipPath: unfold.clipPath }}
      >
        <CardLight kind={kind} progress={hold.progress} strength={glow} />

        <motion.div className="relative p-[1.5em]" style={{ y: unfold.contentY }}>
          <header className="flex items-center justify-between">
            <output className="relative grid overflow-hidden rounded-[0.364em] bg-white/5 px-[0.727em] py-[0.364em] text-[0.6875em] leading-[1.26] font-semibold tracking-[0.08em] text-[#a39bb5] uppercase">
              <AnimatePresence initial={false} mode="popLayout">
                <motion.span
                  key={severity.label}
                  className="col-start-1 row-start-1"
                  initial={{ opacity: 0, y: "80%" }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: "-80%" }}
                  transition={{ bounce: 0, type: "spring", visualDuration: 0.3 }}
                >
                  {severity.label}
                </motion.span>
              </AnimatePresence>
            </output>
            <KindMenu
              container={container}
              disabled={resolved}
              fontSize={fontSize}
              kind={kind}
              onKindChange={(next) => {
                dispatch({ kind: next, type: "kind" });
                onKindChange?.(next);
              }}
            />
          </header>

          <h3
            id={titleId}
            className="mt-[0.889em] text-[1.125em] leading-[1.3] font-semibold break-words text-balance"
          >
            {title}
          </h3>
          {excerpt !== "" && (
            <div className="mt-[0.75em]">
              <Excerpt
                controls={threadId}
                expanded={expanded}
                onExpandedChange={(next) => {
                  dispatch({ expanded: next, type: "expand" });
                }}
              >
                {excerpt}
              </Excerpt>
            </div>
          )}

          <footer className="mt-[1.5em] border-t border-white/5 pt-[1em]">
            <div className="flex items-center justify-between gap-[1em]">
              <span className="flex min-w-0 items-center gap-[0.625em]">
                <Avatar
                  initials={initialsOf(author)}
                  light={SEVERITY[kind].light}
                  resolvedBy={hold.progress}
                />
                <span className="truncate text-[0.8125em] font-medium">{author}</span>
              </span>
              <span className="shrink-0 text-[0.75em] text-[#857b9c]">{date}</span>
            </div>

            <Thread id={threadId} open={expanded} replies={replies} />

            <div className="mt-[1em] flex gap-[0.5em]">
              <ReplyField
                draft={draft}
                inputRef={inputRef}
                onDraftChange={(next) => {
                  dispatch({ draft: next, type: "draft" });
                }}
                onFocus={() => {
                  dispatch({ expanded: true, type: "expand" });
                }}
                onSend={onSend}
              />
              <ResolveButton
                hold={hold}
                resolved={resolved}
                onReopen={() => {
                  onReopen();
                  inputRef.current?.focus();
                }}
              />
            </div>
          </footer>
        </motion.div>

        <motion.div
          aria-hidden
          className="pointer-events-none absolute inset-0 origin-left"
          style={{
            background: severity.light,
            opacity: unfold.seed,
            scaleX: unfold.seedScale,
          }}
        />
      </motion.div>
    </Popover.Popup>
  );
};
