"use client";

import { useEffect, useEffectEvent, useReducer, useRef, useState } from "react";
import { motion, MotionConfig, useReducedMotion } from "motion/react";

import { cn } from "cn";

const EASE_OUT = [0.22, 1, 0.36, 1] as const;

const SHAKE_KEYFRAMES = { x: [0, 6, -6, 4, 0] };

const SHAKE_TRANSITION = {
  duration: 0.28,
  ease: EASE_OUT,
  times: [0, 0.2857, 0.5714, 0.7857, 1],
};

const DROP_S = 0.24;
const STAGGER_S = 0.045;
const FILL_S = 0.07;
const VERIFY_DELAY_MS = 320;
const GLOW_STAGGER_MS = 90;
const CHAR_IN_S = 0.14;
const CHAR_IN_Y = 16;
const BOUNCE_S = 0.65;

const OTP_VARS: React.CSSProperties & Record<`--${string}`, string> = {
  "--otp-cell-h": "3rem",
  "--otp-cell-w": "2.5rem",
  "--otp-gap": "0.5rem",
};

const JOINED_VARS: React.CSSProperties & Record<`--${string}`, string> = {
  "--otp-cell-h": "3.5rem",
  "--otp-cell-w": "3.125rem",
  "--otp-gap": "0rem",
};

const SANITIZE = {
  alphanumeric: /[^a-zA-Z0-9]/gu,
  numeric: /[^0-9]/gu,
} satisfies Record<"numeric" | "alphanumeric", RegExp>;

type VerifyState = "idle" | "verifying" | "success" | "error";

interface Entry {
  readonly state: VerifyState;
  readonly value: string;
}

type EntryEvent =
  | { readonly type: "input"; readonly value: string }
  | { readonly type: "verify" }
  | { readonly type: "settle"; readonly ok: boolean }
  | { readonly type: "clear" };

const reduceEntry = (entry: Entry, event: EntryEvent) => {
  switch (event.type) {
    case "input": {
      return entry.state === "idle" ? { ...entry, value: event.value } : entry;
    }

    case "verify": {
      return entry.state === "idle" ? ({ ...entry, state: "verifying" } satisfies Entry) : entry;
    }

    case "settle": {
      return entry.state === "idle" || entry.state === "verifying"
        ? ({ ...entry, state: event.ok ? "success" : "error" } satisfies Entry)
        : entry;
    }

    case "clear": {
      return { state: "idle", value: "" } satisfies Entry;
    }

    default: {
      return entry;
    }
  }
};

const LIVE_MESSAGE: Record<VerifyState, string> = {
  error: "Wrong code, the field will clear. Try again.",
  idle: "",
  success: "Code verified.",
  verifying: "Checking the code.",
};

const idleTone = (selected: boolean, active: boolean) => {
  if (selected) {
    return "selected";
  }

  return active ? "active" : "idle";
};

const CELL_TONE = {
  active: "border-ring bg-input/40 text-foreground ring-3 ring-ring/50",
  error: "border-destructive/50 bg-input/40 text-destructive",
  idle: "border-input bg-input/40 text-foreground",
  selected: "border-input bg-primary/25 text-foreground",
  success: "border-emerald-500/60 bg-emerald-500/10 text-emerald-500",
  verifying:
    "border-primary/60 bg-input/40 text-foreground animate-[otp-glow_1.2s_ease-in-out_infinite] motion-reduce:animate-none motion-reduce:shadow-[0_0_12px_1px_color-mix(in_oklab,var(--primary)_35%,transparent)]",
} satisfies Record<"idle" | "active" | "selected" | VerifyState, string>;

const JOINED_TONE = {
  active: "z-10 text-foreground outline-2 -outline-offset-2 outline-foreground",
  error: "bg-destructive/5 text-destructive",
  idle: "text-foreground",
  selected: "bg-foreground/10 text-foreground",
  success: "bg-emerald-500/10 text-emerald-500",
  verifying:
    "text-foreground animate-[otp-glow-inset_1.2s_ease-in-out_infinite] motion-reduce:animate-none motion-reduce:shadow-[inset_0_0_12px_1px_color-mix(in_oklab,var(--foreground)_25%,transparent)]",
} satisfies Record<"idle" | "active" | "selected" | VerifyState, string>;

const cellClassName = ({
  group,
  groupAt,
  index,
  joined,
  length,
  tone,
}: {
  group: boolean;
  groupAt: number;
  index: number;
  joined: boolean;
  length: number;
  tone: keyof typeof CELL_TONE;
}) =>
  cn(
    "pointer-events-none flex h-[var(--otp-cell-h)] items-center justify-center overflow-hidden font-mono text-lg font-medium tabular-nums",
    "transition-[border-color,background-color,color,box-shadow,outline-color] duration-150",
    joined
      ? [
          "flex-1 font-sans text-xl font-normal",
          index > 0 && "border-foreground/15 border-l",
          index === 0 && "rounded-l-[calc(var(--radius-2xl)-1px)]",
          index === length - 1 && "rounded-r-[calc(var(--radius-2xl)-1px)]",
          JOINED_TONE[tone],
        ]
      : [
          "w-[var(--otp-cell-w)] rounded-lg border backdrop-blur-sm",
          group && index === groupAt && "ml-3",
          CELL_TONE[tone],
        ],
  );

const STILL = { animate: { y: 0 }, transition: { duration: 0 } };

const glyphMotion = (state: VerifyState, index: number) =>
  state === "error"
    ? {
        animate: { filter: "blur(2px)", opacity: 0, y: "0.5rem" },
        transition: {
          delay: SHAKE_TRANSITION.duration + index * STAGGER_S,
          duration: DROP_S,
          ease: "easeOut" as const,
        },
      }
    : {
        animate: { filter: "blur(0px)", opacity: 1, y: 0 },
        initial: { opacity: 0.2, y: CHAR_IN_Y },
        transition: { duration: CHAR_IN_S, ease: EASE_OUT },
      };

const cellStyle = (state: VerifyState, index: number) => {
  if (state === "success") {
    return { transitionDelay: `${index * FILL_S * 1000}ms` };
  }

  return state === "verifying" ? { animationDelay: `${index * GLOW_STAGGER_MS}ms` } : undefined;
};

const rowMotion = (state: VerifyState) => {
  if (state === "error") {
    return { animate: { ...SHAKE_KEYFRAMES, y: 0 }, transition: SHAKE_TRANSITION };
  }

  return { animate: { x: 0, y: 0 }, transition: SHAKE_TRANSITION };
};

const cellMotion = (state: VerifyState, index: number) =>
  state === "success"
    ? {
        animate: { y: [0, -10, 3, -4, 0] },
        transition: {
          delay: index * FILL_S,
          duration: BOUNCE_S,
          ease: EASE_OUT,
          times: [0, 0.25, 0.5, 0.72, 1],
        },
      }
    : STILL;

const OTPInput = ({
  length,
  defaultValue = "",
  validationType = "numeric",
  normalizeValue,
  verify,
  onSuccess,
  onStateChange,
  group = false,
  joined = false,
  className,
  ...props
}: Omit<
  React.ComponentProps<"input">,
  | "value"
  | "defaultValue"
  | "onChange"
  | "type"
  | "onFocus"
  | "onBlur"
  | "onSelect"
  | "onMouseDown"
  | "className"
  | "style"
  | "children"
> & {
  length: number;
  defaultValue?: string;
  validationType?: "numeric" | "alphanumeric";
  /** Post-sanitize pass, e.g. uppercasing. Applied to typed, pasted and default values alike. */
  normalizeValue?: (value: string) => string;
  /**
   * Your check — sync or async (hit your API). Return `true` for success,
   * `false` for failure, or a string to pass a canonicalized value to
   * `onSuccess` in place of the typed one.
   */
  verify?: (value: string) => boolean | string | Promise<boolean | string>;
  /** Fires after the success cascade has played. */
  onSuccess?: (value: string) => void;
  /** Fires when the field moves between idle, verifying, success and error. */
  onStateChange?: (state: VerifyState) => void;
  /** Split the row in half, like codes read aloud. */
  group?: boolean;
  /**
   * One outlined box split by dividers, filling its container. Each digit
   * bounces inside its cell, so the box holds still.
   */
  joined?: boolean;
  className?: string;
}) => {
  const sanitize = (raw: string) => {
    const stripped = raw.replace(SANITIZE[validationType], "").slice(0, length);

    return normalizeValue ? normalizeValue(stripped) : stripped;
  };

  const [{ state, value }, dispatch] = useReducer(
    reduceEntry,
    defaultValue,
    (initial) => ({ state: "idle", value: sanitize(initial) }) satisfies Entry,
  );

  const [sel, setSel] = useState({ end: 0, start: 0 });
  const [focused, setFocused] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);
  const settleTimerRef = useRef<number>(0);
  const reducedMotion = useReducedMotion();

  const collapsed = sel.start === sel.end;
  const caretCell = Math.min(sel.start, length - 1);
  const groupAt = Math.ceil(length / 2);

  const syncSel = () => {
    const el = inputRef.current;

    if (!el) {
      return;
    }

    const start = el.selectionStart ?? 0;
    const end = el.selectionEnd ?? 0;
    setSel((prev) => (prev.start === start && prev.end === end ? prev : { end, start }));
  };

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    dispatch({ type: "input", value: sanitize(event.target.value) });
  };

  const handleMouseDown = (event: React.MouseEvent) => {
    event.preventDefault();
    const el = inputRef.current;
    el?.focus({ preventScroll: true });
    el?.setSelectionRange(value.length, value.length);
    syncSel();
  };

  const runVerify = useEffectEvent(async (candidate: string) => {
    try {
      return await Promise.resolve(verify ? verify(candidate) : true);
    } catch {
      return false;
    }
  });

  const settle = useEffectEvent((result: boolean | string, candidate: string) => {
    dispatch({ ok: result !== false, type: "settle" });

    if (result === false) {
      const clearDelay =
        reducedMotion === true
          ? 400
          : SHAKE_TRANSITION.duration * 1000 + length * STAGGER_S * 1000 + 260;

      settleTimerRef.current = window.setTimeout(() => {
        dispatch({ type: "clear" });
        const el = inputRef.current;

        if (el && document.activeElement === el) {
          el.setSelectionRange(0, 0);
          syncSel();
        } else {
          setSel({ end: 0, start: 0 });
        }
      }, clearDelay);
    } else {
      const successDelay =
        reducedMotion === true ? 0 : ((length - 1) * FILL_S + BOUNCE_S) * 1000 + 150;

      settleTimerRef.current = window.setTimeout(
        () => onSuccess?.(result === true ? candidate : result),
        successDelay,
      );
    }
  });

  useEffect(() => {
    const timer =
      state === "idle" && value.length === length
        ? window.setTimeout(() => {
            dispatch({ type: "verify" });
          }, VERIFY_DELAY_MS)
        : undefined;

    return () => {
      clearTimeout(timer);
    };
  }, [value, state, length]);

  useEffect(() => {
    let cancelled = false;

    const check = async () => {
      const result = await runVerify(value);

      if (!cancelled) {
        settle(result, value);
      }
    };

    if (state === "verifying") {
      void check();
    }

    return () => {
      cancelled = true;
    };
  }, [value, state]);

  const reportState = useEffectEvent((next: VerifyState) => {
    onStateChange?.(next);
  });

  useEffect(() => {
    reportState(state);
  }, [state]);

  useEffect(
    () => () => {
      clearTimeout(settleTimerRef.current);
    },
    [],
  );

  return (
    <MotionConfig reducedMotion="user">
      <div
        data-slot="otp-input"
        data-state={state}
        translate="no"
        className={cn("relative flex flex-col items-center", className)}
        style={joined ? JOINED_VARS : OTP_VARS}
      >
        <motion.div
          className={cn(
            "relative flex gap-[var(--otp-gap)]",
            joined &&
              "border-foreground/30 bg-foreground/[0.03] w-full overflow-hidden rounded-2xl border backdrop-blur-xl",
          )}
          {...rowMotion(state)}
        >
          {Array.from({ length }, (_, index) => {
            const char = value[index];
            const active = focused && state === "idle" && collapsed && caretCell === index;

            const selected =
              focused && state === "idle" && !collapsed && index >= sel.start && index < sel.end;

            const tone = state === "idle" ? idleTone(selected, active) : state;

            return (
              <motion.div
                key={index}
                className={cellClassName({ group, groupAt, index, joined, length, tone })}
                style={cellStyle(state, index)}
                {...(joined ? STILL : cellMotion(state, index))}
                aria-hidden="true"
              >
                <motion.span
                  className="inline-flex items-center"
                  {...(joined ? cellMotion(state, index) : STILL)}
                >
                  {char !== undefined && char !== "" && (
                    <motion.span key={char} className="inline-block" {...glyphMotion(state, index)}>
                      {char}
                    </motion.span>
                  )}
                  {active && (char === undefined || char === "") && (
                    <span className="h-5 w-[1.5px] animate-[otp-caret-blink_1.1s_linear_infinite] rounded-[1px] bg-foreground motion-reduce:animate-none" />
                  )}
                </motion.span>
              </motion.div>
            );
          })}

          <input
            ref={inputRef}
            data-slot="otp-input-control"
            className={cn(
              "absolute inset-0 h-full w-full cursor-text border-0 bg-transparent font-mono text-lg text-transparent outline-none",
              "pl-[calc(var(--otp-cell-w)/2-0.5ch)] [letter-spacing:calc(var(--otp-cell-w)+var(--otp-gap)-1ch)]",
              "selection:bg-transparent [caret-color:transparent]",
            )}
            type="text"
            value={value}
            inputMode={validationType === "numeric" ? "numeric" : "text"}
            autoComplete="one-time-code"
            autoCapitalize={validationType === "alphanumeric" ? "characters" : "off"}
            aria-invalid={state === "error" || undefined}
            spellCheck={false}
            autoCorrect="off"
            readOnly={state !== "idle"}
            onChange={handleChange}
            onSelect={syncSel}
            onMouseDown={handleMouseDown}
            onFocus={() => {
              setFocused(true);
              const el = inputRef.current;
              el?.setSelectionRange(value.length, value.length);
              syncSel();
            }}
            onBlur={() => {
              setFocused(false);
            }}
            {...props}
          />
        </motion.div>

        <span className="sr-only" aria-live="polite">
          {LIVE_MESSAGE[state]}
        </span>
      </div>
    </MotionConfig>
  );
};

export { OTPInput };
