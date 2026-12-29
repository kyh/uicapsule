"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { useReducedMotion } from "motion/react";

import { DEFAULT_DEMO } from "./default-contacts";
import type { DemoLine } from "./default-contacts";
import type { Contact, Thread } from "./messenger-state";

const RESUME_DELAY = 8000;
const START_DELAY = 900;

interface DemoProgress {
  char: number;
  line: number;
  step: "type" | "answer";
}

export interface DemoOptions {
  /** Let the messenger chat by itself until someone touches it. */
  autoPlay?: boolean;
  /** Seconds between two keystrokes of the demo. */
  typingSpeed?: number;
  /** What the demo types and how the contact answers, looped. */
  demo?: readonly DemoLine[];
}

interface DemoStage extends DemoOptions {
  contact: Contact | undefined;
  threads: Readonly<Record<string, Thread>>;
  blocked: readonly string[];
  /** Seconds from sending a line to the end of the contact's answer. */
  answerTime: number;
  onOpen: (contact: Contact) => void;
  onType: (contact: Contact, text: string) => void;
  onSend: (contact: Contact, line: DemoLine) => void;
  onAnswered: (contact: Contact, line: DemoLine) => void;
}

export const useMessengerDemo = ({
  autoPlay = true,
  typingSpeed = 0.05,
  demo = DEFAULT_DEMO,
  contact,
  threads,
  blocked,
  answerTime,
  onOpen,
  onType,
  onSend,
  onAnswered,
}: DemoStage) => {
  const reduced = useReducedMotion() === true;
  const [isPaused, setIsPaused] = useState(false);
  const progress = useRef<DemoProgress>({ char: 0, line: 0, step: "type" });
  const resume = useRef<ReturnType<typeof setTimeout>>(undefined);
  const isRunning = autoPlay && !reduced && !isPaused && demo.length > 0;

  useEffect(
    () => () => {
      clearTimeout(resume.current);
    },
    [],
  );

  const typeNext = (to: Contact, line: DemoLine) => {
    const { char } = progress.current;

    if (char === 0) {
      onOpen(to);
    }

    if (char < line.say.length) {
      progress.current.char = char + 1;
      onType(to, line.say.slice(0, char + 1));

      return char + 1 === line.say.length ? 0.45 : typingSpeed * (0.6 + Math.random() * 0.8);
    }

    onSend(to, line);
    progress.current.step = "answer";

    return answerTime + 0.9;
  };

  const step = useEffectEvent(() => {
    const line = demo[progress.current.line % demo.length];

    if (!line || !contact || document.hidden) {
      return 1;
    }

    const thread = threads[contact.id];
    const isUserDraft = thread?.draftBy === "user" && thread.draft !== "";

    if (blocked.includes(contact.id) || isUserDraft) {
      return 2;
    }

    if (progress.current.step === "type") {
      return typeNext(contact, line);
    }

    onAnswered(contact, line);
    progress.current = { char: 0, line: progress.current.line + 1, step: "type" };

    return line.nudge === true || line.wink !== undefined ? 2.2 : 1.2;
  });

  useEffect(() => {
    if (!isRunning) {
      return () => null;
    }

    let timer: ReturnType<typeof setTimeout>;

    const tick = () => {
      timer = setTimeout(tick, step() * 1000);
    };

    timer = setTimeout(tick, START_DELAY);

    return () => {
      clearTimeout(timer);
    };
  }, [isRunning]);

  const finishLine = () => {
    const { char, line, step: phase } = progress.current;
    const text = demo[line % demo.length]?.say ?? "";

    if (contact && phase === "type" && char > 0 && char < text.length) {
      progress.current.char = text.length;
      onType(contact, text);
    }
  };

  const yieldDemo = () => {
    if (isRunning) {
      finishLine();
      setIsPaused(true);
    }

    clearTimeout(resume.current);
    resume.current = setTimeout(() => {
      setIsPaused(false);
    }, RESUME_DELAY);
  };

  return { isRunning, yieldDemo };
};
