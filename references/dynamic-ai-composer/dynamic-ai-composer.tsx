"use client";

import { useCallback, useEffect, useReducer, useRef } from "react";
import type { ComponentProps } from "react";
import { ArrowUp, Check, Mic, Plus, Sparkles, X } from "lucide-react";
import { AnimatePresence, motion, useAnimate } from "motion/react";
import type { Transition } from "motion/react";
import { cn } from "cn";

const noop = () => null;

type Mode = "idle" | "input" | "listening" | "thinking" | "responding";

interface Exchange {
  prompt: string;
  words: { id: string; text: string }[];
}

interface ComposerState {
  mode: Mode;
  draft: string;
  exchange: Exchange | null;
  streamedCount: number;
  elapsed: number;
}

type ComposerAction =
  | { type: "open" }
  | { type: "edit"; draft: string }
  | { type: "cancel" }
  | { type: "listen" }
  | { type: "tick" }
  | { type: "submit"; exchange: Exchange }
  | { type: "respond" }
  | { type: "stream"; count: number }
  | { type: "reset" };

const initialComposer: ComposerState = {
  draft: "",
  elapsed: 0,
  exchange: null,
  mode: "idle",
  streamedCount: 0,
};

const composerReducer = (state: ComposerState, action: ComposerAction) => {
  switch (action.type) {
    case "open": {
      return { ...state, mode: "input" } satisfies ComposerState;
    }

    case "edit": {
      return { ...state, draft: action.draft } satisfies ComposerState;
    }

    case "cancel": {
      return { ...state, mode: "idle" } satisfies ComposerState;
    }

    case "listen": {
      return { ...state, elapsed: 0, mode: "listening" } satisfies ComposerState;
    }

    case "tick": {
      return { ...state, elapsed: state.elapsed + 1 } satisfies ComposerState;
    }

    case "submit": {
      return {
        ...state,
        exchange: action.exchange,
        mode: "thinking",
        streamedCount: 0,
      } satisfies ComposerState;
    }

    case "respond": {
      return { ...state, mode: "responding" } satisfies ComposerState;
    }

    case "stream": {
      return { ...state, streamedCount: action.count } satisfies ComposerState;
    }

    case "reset": {
      return { ...state, exchange: null, mode: "idle", streamedCount: 0 } satisfies ComposerState;
    }

    default: {
      return state;
    }
  }
};

const VOICE_PROMPTS = [
  "What makes a voice interface feel alive?",
  "How should an input morph between states?",
] as const;

const RESPONSES = [
  "Great voice UI breathes with you. The waveform should track real amplitude, the container should swell slightly as you speak, and silence should feel like the interface leaning in — not a dead sensor waiting for a timeout.",
  "One container, many shapes. Keep the border radius continuous, crossfade contents through a light blur, and let a spring drive every size change so each state feels like the same object stretching, never a cut between screens.",
  "Morphing earns trust when nothing teleports. Anchor the capsule in place, animate width and height from the same origin, and stagger content in a beat after the container settles so the shape reads first and the details second.",
] as const;

const WIDTHS = {
  idle: "w-[260px]",
  input: "w-[min(400px,calc(100vw-48px))]",
  listening: "w-[300px]",
  responding: "w-[min(420px,calc(100vw-48px))]",
  thinking: "w-[200px]",
} satisfies Record<Mode, string>;

const pickIndex = (length: number) => Math.floor(Math.random() * length);

const ListeningWave = ({ bars }: { bars: number }) => (
  <div className="flex h-8 flex-1 items-center justify-center gap-[3px]">
    {Array.from({ length: bars }, (_, index) => {
      const envelope = 0.3 + 0.7 * Math.sin((index / Math.max(bars - 1, 1)) * Math.PI);
      const wobble = 0.45 + (Math.sin(index * 12.9898) * 0.5 + 0.5) * 0.55;

      return (
        <motion.div
          key={index}
          className="h-7 w-[3px] rounded-full bg-white"
          animate={{ scaleY: [0.12, envelope * wobble, 0.22, envelope, 0.12] }}
          transition={{
            delay: (index % 7) * 0.07,
            duration: 0.9 + (index % 5) * 0.13,
            ease: "easeInOut",
            repeat: Infinity,
          }}
        />
      );
    })}
  </div>
);

interface ThinkingSweepProps {
  radius: number;
  surface: string;
  sweepFrom: string;
  sweepTo: string;
}

const ThinkingSweep = ({ radius, surface, sweepFrom, sweepTo }: ThinkingSweepProps) => (
  <div
    aria-hidden
    className="pointer-events-none absolute inset-0 overflow-hidden"
    style={{ borderRadius: radius }}
  >
    <motion.div
      className="absolute inset-[-150%]"
      style={{
        background: `conic-gradient(from 0deg, transparent 0%, transparent 62%, ${sweepFrom} 80%, ${sweepTo} 90%, transparent 100%)`,
      }}
      animate={{ rotate: 360 }}
      transition={{ duration: 1.6, ease: "linear", repeat: Infinity }}
    />
    <div
      className="absolute inset-[1.5px]"
      style={{ backgroundColor: surface, borderRadius: Math.max(radius - 1.5, 0) }}
    />
  </div>
);

/** Props for {@link DynamicAiComposer}. Every field is optional and defaults to the original look. */
export interface DynamicAiComposerProps {
  /** Waveform bars while listening. */
  bars?: number;
  /** Spring bounce of every morph, 0 to 1. */
  bounce?: number;
  /** Spring duration of every morph, in seconds. */
  duration?: number;
  /** Peak opacity of the halo pulsed on each state change, 0 to 1. */
  glow?: number;
  /** Idle and input prompt text. */
  placeholder?: string;
  /** Capsule corner radius, in pixels. */
  radius?: number;
  /** Capsule fill color. */
  surface?: string;
  /** Leading color of the thinking border sweep. */
  sweepFrom?: string;
  /** Trailing color of the thinking border sweep. */
  sweepTo?: string;
  /** How long the thinking state holds before streaming, in milliseconds. */
  thinkingMs?: number;
  /** Base delay between streamed words, in milliseconds. */
  wordDelayMs?: number;
}

export const DynamicAiComposer = ({
  bars = 21,
  bounce = 0.3,
  duration = 0.55,
  glow = 0.55,
  placeholder = "Ask anything",
  radius = 24,
  surface = "#171717",
  sweepFrom = "#a78bfa",
  sweepTo = "#67e8f9",
  thinkingMs = 1500,
  wordDelayMs = 60,
  className,
  ...props
}: DynamicAiComposerProps & Omit<ComponentProps<"div">, keyof DynamicAiComposerProps | "ref">) => {
  const spring: Transition = { bounce, duration, type: "spring" };

  const [{ draft, elapsed, exchange, mode, streamedCount }, dispatch] = useReducer(
    composerReducer,
    initialComposer,
  );

  const [scope, animateShake] = useAnimate();

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const timeoutsRef = useRef(new Set<ReturnType<typeof setTimeout>>());

  const queue = useCallback((task: () => void, delay: number) => {
    const id = setTimeout(() => {
      timeoutsRef.current.delete(id);
      task();
    }, delay);

    timeoutsRef.current.add(id);
  }, []);

  useEffect(() => {
    const timeouts = timeoutsRef.current;

    return () => {
      for (const id of timeouts) {
        clearTimeout(id);
      }
    };
  }, []);

  useEffect(() => {
    if (mode === "input") {
      textareaRef.current?.focus();
    }
  }, [mode]);

  useEffect(() => {
    if (mode !== "listening") {
      return noop;
    }

    const interval = setInterval(() => {
      dispatch({ type: "tick" });
    }, 1000);

    return () => {
      clearInterval(interval);
    };
  }, [mode]);

  const submit = useCallback(
    (prompt: string) => {
      const response = RESPONSES[pickIndex(RESPONSES.length)];

      if (!response) {
        return;
      }

      const words = response.split(" ").map((text) => ({ id: crypto.randomUUID(), text }));
      dispatch({ exchange: { prompt, words }, type: "submit" });

      queue(() => {
        dispatch({ type: "respond" });

        const step = (index: number) => {
          dispatch({ count: index + 1, type: "stream" });

          if (index + 1 < words.length) {
            queue(
              () => {
                step(index + 1);
              },
              wordDelayMs + (((index * 37) % 60) * wordDelayMs) / 60,
            );
          }
        };

        queue(() => {
          step(0);
        }, 250);
      }, thinkingMs);
    },
    [queue, thinkingMs, wordDelayMs],
  );

  const handleSend = useCallback(() => {
    const prompt = draft.trim();

    if (!prompt) {
      animateShake(scope.current, { x: [0, -10, 10, -6, 6, 0] }, { duration: 0.4 });

      return;
    }

    dispatch({ draft: "", type: "edit" });
    submit(prompt);
  }, [animateShake, draft, scope, submit]);

  const handleVoiceConfirm = useCallback(() => {
    const prompt = VOICE_PROMPTS[pickIndex(VOICE_PROMPTS.length)];

    if (!prompt) {
      return;
    }

    submit(prompt);
  }, [submit]);

  const reset = useCallback(() => {
    dispatch({ type: "reset" });
  }, []);

  const isStreamDone = exchange !== null && streamedCount >= exchange.words.length;

  const isLoading = mode === "thinking" || (mode === "responding" && !isStreamDone);
  const glowKey = `${mode}-${isLoading ? "loading" : "settled"}`;

  const content = (() => {
    switch (mode) {
      case "idle": {
        return (
          <div className="flex h-12 items-center gap-1 pr-2 pl-4">
            <button
              type="button"
              onClick={() => {
                dispatch({ type: "open" });
              }}
              className="flex h-full flex-1 items-center gap-2.5 text-left"
            >
              <Sparkles className="size-4 text-white/50" />
              <span className="text-sm text-white/45">{placeholder}</span>
            </button>
            <button
              type="button"
              aria-label="Start voice input"
              onClick={() => {
                dispatch({ type: "listen" });
              }}
              className="grid size-8 place-items-center rounded-full text-white/60 transition-colors hover:bg-white/10 hover:text-white"
            >
              <Mic className="size-4" />
            </button>
          </div>
        );
      }

      case "input": {
        return (
          <div className="flex flex-col">
            <textarea
              ref={textareaRef}
              rows={2}
              value={draft}
              onChange={(event) => {
                dispatch({ draft: event.target.value, type: "edit" });
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  handleSend();
                }

                if (event.key === "Escape") {
                  dispatch({ type: "cancel" });
                }
              }}
              placeholder={`${placeholder}…`}
              className="w-full resize-none bg-transparent px-4 pt-3.5 text-sm leading-6 text-white outline-none placeholder:text-white/40"
            />
            <div className="flex items-center gap-1 p-2">
              <button
                type="button"
                aria-label="Add attachment"
                className="grid size-8 place-items-center rounded-full text-white/50 transition-colors hover:bg-white/10 hover:text-white"
              >
                <Plus className="size-4" />
              </button>
              <div className="flex-1" />
              <button
                type="button"
                aria-label="Start voice input"
                onClick={() => {
                  dispatch({ type: "listen" });
                }}
                className="grid size-8 place-items-center rounded-full text-white/50 transition-colors hover:bg-white/10 hover:text-white"
              >
                <Mic className="size-4" />
              </button>
              <button
                type="button"
                aria-label="Send message"
                onClick={handleSend}
                className="grid size-8 place-items-center rounded-full bg-white text-neutral-900 transition-transform hover:scale-105 active:scale-95"
              >
                <ArrowUp className="size-4" />
              </button>
            </div>
          </div>
        );
      }

      case "listening": {
        return (
          <div className="flex h-12 items-center gap-2 px-2">
            <button
              type="button"
              aria-label="Cancel voice input"
              onClick={() => {
                dispatch({ type: "cancel" });
              }}
              className="grid size-8 shrink-0 place-items-center rounded-full text-white/50 transition-colors hover:bg-white/10 hover:text-white"
            >
              <X className="size-4" />
            </button>
            <ListeningWave bars={bars} />
            <span className="w-8 shrink-0 text-center text-xs tabular-nums text-white/50">
              {Math.floor(elapsed / 60)}:{String(elapsed % 60).padStart(2, "0")}
            </span>
            <button
              type="button"
              aria-label="Confirm voice input"
              onClick={handleVoiceConfirm}
              className="grid size-8 shrink-0 place-items-center rounded-full bg-white text-neutral-900 transition-transform hover:scale-105 active:scale-95"
            >
              <Check className="size-4" />
            </button>
          </div>
        );
      }

      case "thinking": {
        return (
          <div className="flex h-12 items-center justify-center gap-2.5 px-4">
            <Sparkles className="size-4 text-violet-300" />
            <motion.span
              className="bg-[linear-gradient(90deg,rgba(255,255,255,0.25)_0%,rgba(255,255,255,0.95)_50%,rgba(255,255,255,0.25)_100%)] bg-[length:200%_100%] bg-clip-text text-sm text-transparent"
              animate={{ backgroundPosition: ["150% 0%", "-150% 0%"] }}
              transition={{ duration: 1.4, ease: "linear", repeat: Infinity }}
            >
              Thinking…
            </motion.span>
          </div>
        );
      }

      case "responding": {
        return (
          <div className="flex flex-col gap-2 px-4 py-3.5">
            <p className="flex items-center gap-2 text-xs text-white/40">
              <Sparkles className="size-3 shrink-0 text-violet-300/70" />
              <span className="truncate">{exchange?.prompt}</span>
            </p>
            <p className="min-h-12 text-sm leading-6 text-white/90">
              {exchange?.words.slice(0, streamedCount).map((word) => (
                <motion.span
                  key={word.id}
                  initial={{ filter: "blur(4px)", opacity: 0 }}
                  animate={{ filter: "blur(0px)", opacity: 1 }}
                  transition={{ duration: 0.3 }}
                >
                  {word.text}{" "}
                </motion.span>
              ))}
            </p>
            <AnimatePresence>
              {isStreamDone && (
                <motion.div
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="flex justify-end"
                >
                  <button
                    type="button"
                    onClick={reset}
                    className="rounded-full px-3 py-1.5 text-xs text-white/50 transition-colors hover:bg-white/10 hover:text-white"
                  >
                    Ask again
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        );
      }

      default: {
        return null;
      }
    }
  })();

  return (
    <div
      data-slot="dynamic-ai-composer"
      className={cn("relative", className)}
      {...props}
      ref={scope}
    >
      <AnimatePresence>
        <motion.div
          key={glowKey}
          aria-hidden
          className="pointer-events-none absolute -inset-2 bg-[conic-gradient(from_0deg,#60a5fa,#a78bfa,#f472b6,#38bdf8,#60a5fa)] blur-xl"
          style={{ borderRadius: radius + 8 }}
          initial={{ opacity: 0 }}
          animate={{ opacity: [0, glow, 0] }}
          exit={{ opacity: 0, transition: { duration: 0.25 } }}
          transition={{ duration: 1.2, ease: "easeInOut", repeat: isLoading ? Infinity : 0 }}
        />
      </AnimatePresence>

      <motion.div
        layout
        style={{ backgroundColor: surface, borderRadius: radius }}
        transition={spring}
        className={cn(
          "relative overflow-hidden shadow-2xl shadow-black/50 ring-1 ring-white/10",
          WIDTHS[mode],
        )}
      >
        {mode === "thinking" && (
          <ThinkingSweep
            radius={radius}
            surface={surface}
            sweepFrom={sweepFrom}
            sweepTo={sweepTo}
          />
        )}
        <motion.div
          key={mode}
          className="relative"
          initial={{ filter: "blur(6px)", opacity: 0, scale: 0.92 }}
          animate={{
            filter: "blur(0px)",
            opacity: 1,
            scale: 1,
            transition: { ...spring, delay: 0.05 },
          }}
        >
          {content}
        </motion.div>
      </motion.div>
    </div>
  );
};
