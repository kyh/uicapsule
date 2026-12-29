import { useCallback, useId, useRef, useState } from "react";
import { Button } from "@base-ui/react/button";
import { AnimatePresence, motion } from "motion/react";
import { cn } from "cn";

import { Avatar } from "./card-light";
import type { AnnotationReply } from "./note-state";

const UNFOLD = { bounce: 0.1, type: "spring", visualDuration: 0.4 } as const;

const useHeight = () => {
  const observerRef = useRef<ResizeObserver>(null);
  const [height, setHeight] = useState<number | null>(null);

  const ref = useCallback((node: HTMLElement | null) => {
    observerRef.current?.disconnect();

    if (!node) {
      return;
    }

    const measure = () => {
      setHeight(node.offsetHeight);
    };

    measure();
    observerRef.current = new ResizeObserver(measure);
    observerRef.current.observe(node);
  }, []);

  return { height, ref };
};

interface ExcerptProps {
  children: string;
  expanded: boolean;
  onExpandedChange: (expanded: boolean) => void;
  controls: string;
}

export const Excerpt = ({ children, expanded, onExpandedChange, controls }: ExcerptProps) => {
  const full = useHeight();
  const clamped = useHeight();
  const [settled, setSettled] = useState(true);
  const isClamped = !expanded && settled;

  if (expanded && settled) {
    setSettled(false);
  }

  return (
    <Button
      type="button"
      data-slot="annotation-card-excerpt"
      aria-controls={controls}
      aria-expanded={expanded}
      className="group/excerpt relative block w-full cursor-pointer rounded-[0.35em] text-start text-[0.875em] leading-[1.6] text-[#a39bb5] outline-0 outline-offset-4 outline-[#3b82f6] transition-colors duration-200 hover:text-[#c9c2d8] focus-visible:outline-2"
      onClick={() => {
        onExpandedChange(!expanded);
      }}
    >
      <motion.span
        className="block overflow-hidden"
        initial={false}
        animate={{ height: (expanded ? full.height : clamped.height) ?? "auto" }}
        transition={UNFOLD}
        onAnimationComplete={() => {
          setSettled(!expanded);
        }}
      >
        <span ref={full.ref} className={cn(isClamped ? "line-clamp-3" : "block")}>
          {children}
        </span>
      </motion.span>
      <span
        ref={clamped.ref}
        aria-hidden
        className="invisible absolute inset-x-0 top-0 line-clamp-3"
      >
        {children}
      </span>
    </Button>
  );
};

const initialsOf = (name: string) =>
  name
    .split(/\s+/u)
    .map((word) => word.charAt(0))
    .join("")
    .slice(0, 2)
    .toUpperCase();

interface ThreadProps {
  id: string;
  open: boolean;
  replies: readonly AnnotationReply[];
}

export const Thread = ({ id, open, replies }: ThreadProps) => {
  const list = useHeight();
  const labelId = useId();
  const isOpen = open && replies.length > 0;

  return (
    <motion.div
      id={id}
      data-slot="annotation-card-thread"
      inert={!isOpen}
      className="overflow-hidden"
      initial={false}
      animate={{ height: isOpen ? (list.height ?? 0) : 0, opacity: isOpen ? 1 : 0 }}
      transition={UNFOLD}
    >
      <div ref={list.ref} className="pt-[1em]">
        <p id={labelId} className="sr-only">
          Replies
        </p>
        <ul aria-labelledby={labelId} className="flex flex-col gap-[0.75em]">
          <AnimatePresence initial={false}>
            {replies.map((reply) => (
              <motion.li
                key={reply.id}
                className="flex items-start gap-[0.625em]"
                initial={{ opacity: 0, scale: 0.94, y: 10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                transition={{ bounce: 0.2, type: "spring", visualDuration: 0.35 }}
              >
                <Avatar initials={initialsOf(reply.author)} light="#2b2145" />
                <div className="min-w-0 flex-1 pt-[0.15em]">
                  <p className="text-[0.8125em] leading-[1.45] text-pretty break-words text-[#a39bb5]">
                    <span className="me-[0.5em] font-medium text-white">{reply.author}</span>
                    {reply.text}
                  </p>
                </div>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      </div>
    </motion.div>
  );
};

export { initialsOf };
