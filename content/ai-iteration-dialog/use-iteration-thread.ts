import { useEffect, useReducer, useRef } from "react";
import { animate, useMotionValue, useReducedMotion } from "motion/react";

import { draftIteration } from "./draft-iteration";
import type { IterationRequest, IterationResult } from "./draft-iteration";
import { isBusy, openThread, threadReducer } from "./thread-state";
import type { OpeningIteration } from "./thread-state";
import type { Wireframe } from "./wireframe";

interface PlayOptions {
  onUpdate?: (value: number) => void;
  seconds: number;
  signal: AbortSignal;
  to?: number;
}

const play = async ({ onUpdate, seconds, signal, to = 1 }: PlayOptions) => {
  const controls = animate(0, to, {
    duration: Math.max(seconds, 0.01),
    ease: "linear",
    onUpdate,
  });

  signal.addEventListener("abort", () => {
    controls.stop();
  });

  await controls;
  signal.throwIfAborted();
};

const whole = (onCount: (count: number) => void) => {
  let last = 0;

  return (value: number) => {
    if (Math.floor(value) > last) {
      last = Math.floor(value);
      onCount(last);
    }
  };
};

export interface IterationThreadOptions {
  buildDuration?: number;
  onIterate?: (request: IterationRequest) => IterationResult | Promise<IterationResult>;
  onVersionChange?: (version: number, wireframe: Wireframe) => void;
  opening: OpeningIteration;
  stepDuration?: number;
  wordDelay?: number;
}

/** Owns the thread, its versions and the clock that plays a reply. */
export const useIterationThread = ({
  buildDuration = 2.4,
  onIterate = draftIteration,
  onVersionChange,
  opening,
  stepDuration = 0.5,
  wordDelay = 55,
}: IterationThreadOptions) => {
  const [state, dispatch] = useReducer(threadReducer, opening, openThread);
  const reduced = useReducedMotion() ?? false;
  const head = useMotionValue(0);
  const progress = useMotionValue(1);
  const runRef = useRef<AbortController | null>(null);

  const { selected, versions } = state;
  const busy = isBusy(state);
  const current = versions[selected] ?? opening.wireframe;

  useEffect(
    () => () => {
      runRef.current?.abort();
    },
    [],
  );

  const select = (version: number) => {
    const target = Math.min(Math.max(version, 0), versions.length - 1);
    dispatch({ type: "select", version: target });

    animate(
      head,
      target,
      reduced ? { duration: 0 } : { bounce: 0.18, type: "spring", visualDuration: 0.45 },
    );
  };

  const scrub = (position: number) => {
    head.stop();
    head.set(position);
    dispatch({ type: "select", version: Math.round(position) });
  };

  const iterate = async (prompt: string, attachments: string[], signal: AbortSignal) => {
    const [result] = await Promise.all([
      onIterate({ attachments, prompt, signal, wireframe: current }),
      play({ seconds: stepDuration, signal }),
    ]);

    signal.throwIfAborted();

    const lines = result.steps.length;
    const words = result.reply.split(" ").length;

    dispatch({ steps: result.steps, type: "plan" });

    await play({
      onUpdate: whole((count) => {
        dispatch({ count, type: "step" });
      }),
      seconds: stepDuration * lines,
      signal,
      to: lines,
    });

    progress.set(0);
    dispatch({ result, type: "build" });

    await Promise.all([
      play({
        onUpdate: whole((count) => {
          dispatch({ count, type: "stream" });
        }),
        seconds: reduced ? 0 : (words * wordDelay) / 1000,
        signal,
        to: words,
      }),
      play({
        onUpdate: (value) => {
          progress.set(value);
        },
        seconds: buildDuration,
        signal,
      }),
    ]);

    head.set(versions.length);
    dispatch({ type: "settle" });
    onVersionChange?.(versions.length, result.wireframe);
  };

  const run = async (prompt: string, attachments: string[]) => {
    const controller = new AbortController();
    const { signal } = controller;

    runRef.current = controller;
    dispatch({ attachments, prompt, type: "send" });

    try {
      await iterate(prompt, attachments, signal);
    } catch {
      if (!signal.aborted) {
        dispatch({ message: "That iteration did not go through.", type: "fail" });
      }
    }
  };

  const send = (prompt: string, attachments: string[] = []) => {
    if (!busy && prompt.trim() !== "") {
      void run(prompt.trim(), attachments);
    }
  };

  const stop = () => {
    runRef.current?.abort();
    dispatch({ type: "stop" });
  };

  return { busy, current, dispatch, head, progress, scrub, select, send, state, stop };
};
