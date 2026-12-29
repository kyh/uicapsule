"use client";

import {
  createContext,
  use,
  useEffect,
  useEffectEvent,
  useMemo,
  useReducer,
  useRef,
  useState,
} from "react";
import type { ComponentProps, KeyboardEvent } from "react";
import { Button } from "@base-ui/react/button";
import { cva } from "class-variance-authority";
import type { VariantProps } from "class-variance-authority";
import { cn } from "cn";
import { motion, useMotionValue, useReducedMotion } from "motion/react";
import type { MotionValue } from "motion/react";
import { createCapsuleEngine } from "./capsule-engine";
import type { CapsuleEngine, CapsuleLook, CapsuleStatus } from "./capsule-engine";

export type { CapsuleStatus } from "./capsule-engine";

const RESUME_AFTER_MS = 4000;
const STATUSES = ["idle", "running", "done"] as const;

const DEFAULT_LABELS = {
  done: "Online",
  idle: "Initialize",
  running: "Starting",
} as const satisfies Record<CapsuleStatus, string>;

interface FieldContextValue {
  engine: CapsuleEngine;
  supported: boolean;
  touched: boolean;
  calm: boolean;
  labelX: MotionValue<number>;
  labelY: MotionValue<number>;
  labelScale: MotionValue<number>;
}

const FieldContext = createContext<FieldContextValue | null>(null);

const useField = () => {
  const value = use(FieldContext);

  if (value === null) {
    throw new Error("GlassCapsuleButton must be rendered inside <GlassCapsuleField>");
  }

  return value;
};

type FieldOptions = Partial<Omit<CapsuleLook, "calm">>;

export const GlassCapsuleField = ({
  tint = "#6699e6",
  caustics = 1,
  refraction = 1,
  speed = 1,
  rippleStrength = 1,
  bounce = 0.7,
  className,
  children,
  ...props
}: FieldOptions & Omit<ComponentProps<"div">, keyof FieldOptions>) => {
  const calm = useReducedMotion() === true;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fieldRef = useRef<HTMLDivElement>(null);
  const [supported, setSupported] = useState(true);
  const [touched, setTouched] = useState(false);

  const engine = useMemo(() => createCapsuleEngine(), []);

  const labelX = useMotionValue(0);
  const labelY = useMotionValue(0);
  const labelScale = useMotionValue(1);

  useEffect(() => {
    engine.configure({ bounce, calm, caustics, refraction, rippleStrength, speed, tint });
  }, [bounce, calm, caustics, engine, refraction, rippleStrength, speed, tint]);

  useEffect(() => {
    const canvas = canvasRef.current;

    if (canvas === null) {
      return () => null;
    }

    const mount = engine.mount({
      canvas,
      onLabel: ({ x, y, scale }) => {
        labelX.set(x);
        labelY.set(y);
        labelScale.set(scale);
      },
    });

    setSupported(mount.supported);

    return mount.unmount;
  }, [engine, labelScale, labelX, labelY]);

  useEffect(() => {
    const field = fieldRef.current;
    let resume = 0;

    if (field === null) {
      return () => null;
    }

    const touch = () => {
      setTouched(true);
      window.clearTimeout(resume);
      resume = window.setTimeout(() => {
        setTouched(false);
        engine.rest();
      }, RESUME_AFTER_MS);
    };

    const follow = (event: PointerEvent) => {
      touch();
      engine.aimAt(event.clientX, event.clientY);
    };

    const leave = () => {
      engine.rest();
    };

    field.addEventListener("pointermove", follow);
    field.addEventListener("pointerdown", follow, { capture: true });
    field.addEventListener("pointerleave", leave);
    field.addEventListener("keydown", touch);
    field.addEventListener("focusin", touch);

    return () => {
      window.clearTimeout(resume);
      field.removeEventListener("pointermove", follow);
      field.removeEventListener("pointerdown", follow, { capture: true });
      field.removeEventListener("pointerleave", leave);
      field.removeEventListener("keydown", touch);
      field.removeEventListener("focusin", touch);
    };
  }, [engine]);

  const value = useMemo(
    () => ({ calm, engine, labelScale, labelX, labelY, supported, touched }),
    [calm, engine, labelScale, labelX, labelY, supported, touched],
  );

  return (
    <FieldContext value={value}>
      <div
        data-slot="glass-capsule-field"
        className={cn(
          "relative isolate flex items-center justify-center overflow-hidden bg-[#050507]",
          !supported &&
            "bg-[radial-gradient(60%_80%_at_30%_20%,#0d1520_0,transparent_70%),radial-gradient(50%_60%_at_75%_80%,#1a1611_0,transparent_70%)]",
          className,
        )}
        {...props}
        ref={fieldRef}
      >
        <canvas
          ref={canvasRef}
          aria-hidden
          className={cn(
            "pointer-events-none absolute inset-0 -z-10 size-full",
            !supported && "invisible",
          )}
        />
        {children}
      </div>
    </FieldContext>
  );
};

const capsuleVariants = cva(
  "relative flex max-w-[94%] cursor-pointer touch-manipulation items-center justify-center rounded-full px-[5.33em] py-[2em] font-[Inter,system-ui,sans-serif] leading-[1.25] font-medium tracking-[0.25em] text-white/85 uppercase outline-offset-8 outline-white/70 transition-colors duration-300 select-none [-webkit-tap-highlight-color:transparent] hover:text-white focus-visible:text-white focus-visible:outline-[1.5px] data-disabled:cursor-default",
  {
    defaultVariants: { size: "md" },
    variants: {
      size: {
        lg: "text-[22px]",
        md: "text-[16px]",
        sm: "text-[12px]",
      },
    },
  },
);

interface RunState {
  status: CapsuleStatus;
  rehearsal: boolean;
}

type RunAction = { type: "run"; rehearsal: boolean } | { type: "finish" } | { type: "reset" };

const IDLE: RunState = { rehearsal: false, status: "idle" };

const runReducer = (state: RunState, action: RunAction) => {
  if (action.type === "run" && (state.rehearsal || state.status === "idle")) {
    return { rehearsal: action.rehearsal, status: "running" as const };
  }

  if (action.type === "finish" && state.status === "running") {
    return { ...state, status: "done" as const };
  }

  return action.type === "reset" ? IDLE : state;
};

interface CapsuleButtonOptions extends VariantProps<typeof capsuleVariants> {
  labels?: Record<CapsuleStatus, string>;
  duration?: number;
  hold?: number;
  autoPlay?: boolean;
  onRun?: () => Promise<void> | void;
  onStatusChange?: (status: CapsuleStatus) => void;
}

const isPressKey = (event: KeyboardEvent) => event.key === " " || event.key === "Enter";

export const GlassCapsuleButton = ({
  labels = DEFAULT_LABELS,
  duration = 2.4,
  hold = 2.2,
  autoPlay = false,
  onRun,
  onStatusChange,
  size,
  disabled = false,
  className,
  ...props
}: CapsuleButtonOptions & Omit<ComponentProps<typeof Button>, keyof CapsuleButtonOptions>) => {
  const { calm, engine, labelScale, labelX, labelY, supported, touched } = useField();
  const buttonRef = useRef<HTMLButtonElement>(null);

  const [{ rehearsal, status }, dispatch] = useReducer(runReducer, IDLE);

  const timed = rehearsal || onRun === undefined;
  const announcedRef = useRef<CapsuleStatus>("idle");

  const announceStatus = useEffectEvent((next: CapsuleStatus) => {
    if (next !== announcedRef.current) {
      announcedRef.current = next;
      onStatusChange?.(next);
    }
  });

  useEffect(() => {
    const button = buttonRef.current;

    return button === null ? () => null : engine.attach(button);
  }, [engine]);

  useEffect(() => {
    engine.setStatus(status, timed ? duration : null, !rehearsal);

    if (status === "idle" || (status === "running" && !timed)) {
      return () => null;
    }

    const timer = window.setTimeout(
      () => {
        dispatch({ type: status === "running" ? "finish" : "reset" });
      },
      (status === "running" ? duration : hold) * 1000,
    );

    return () => {
      window.clearTimeout(timer);
    };
  }, [duration, engine, hold, rehearsal, status, timed]);

  useEffect(() => {
    announceStatus(rehearsal ? "idle" : status);
  }, [rehearsal, status]);

  const rehearsing = autoPlay && !calm && !touched && !disabled && status === "idle";

  useEffect(() => {
    if (!rehearsing) {
      return () => null;
    }

    engine.rest();

    const beats = [
      window.setTimeout(() => {
        engine.aim(-3.4, 1.5);
      }, 500),
      window.setTimeout(() => {
        engine.setHover(true);
        engine.aim(0.9, 0.35);
      }, 1000),
      window.setTimeout(() => {
        engine.press();
      }, 1700),
      window.setTimeout(() => {
        engine.release();
        dispatch({ rehearsal: true, type: "run" });
      }, 1880),
    ];

    return () => {
      for (const beat of beats) {
        window.clearTimeout(beat);
      }

      engine.release();
    };
  }, [engine, rehearsing]);

  useEffect(() => {
    if (rehearsal && status === "done") {
      engine.rest();
    }
  }, [engine, rehearsal, status]);

  useEffect(() => {
    if (!autoPlay) {
      engine.rest();
    }
  }, [autoPlay, engine]);

  useEffect(() => {
    if (rehearsal && touched) {
      dispatch({ type: "reset" });
    }
  }, [rehearsal, touched]);

  const run = async () => {
    dispatch({ rehearsal: false, type: "run" });

    if (onRun === undefined) {
      return;
    }

    try {
      await onRun();
      dispatch({ type: "finish" });
    } catch (error) {
      dispatch({ type: "reset" });
      throw error;
    }
  };

  return (
    <>
      <Button
        data-slot="glass-capsule-button"
        data-status={status}
        className={cn(
          capsuleVariants({ size }),
          disabled && "opacity-60",
          !supported &&
            "border border-white/35 bg-[linear-gradient(180deg,rgb(255_255_255/0.16),rgb(255_255_255/0.03)_45%,rgb(120_170_255/0.12))] shadow-[inset_0_1px_10px_rgb(255_255_255/0.25),inset_-14px_10px_18px_-12px_rgb(255_255_255/0.5),0_10px_30px_rgb(0_0_0/0.5)] transition-[scale] active:scale-x-103 active:scale-y-90",
          className,
        )}
        focusableWhenDisabled
        {...props}
        ref={buttonRef}
        aria-busy={status === "running" && !rehearsal}
        disabled={disabled || (status !== "idle" && !rehearsal)}
        onClick={(event) => {
          props.onClick?.(event);

          if (!event.defaultPrevented) {
            void run();
          }
        }}
        onPointerLeave={() => {
          engine.release();
        }}
        onPointerDown={() => {
          engine.press();
        }}
        onPointerUp={() => {
          engine.release();
        }}
        onPointerCancel={() => {
          engine.release();
        }}
        onKeyDown={(event) => {
          if (isPressKey(event)) {
            engine.press();
          }
        }}
        onKeyUp={() => {
          engine.release();
        }}
        onBlur={() => {
          engine.release();
        }}
      >
        <motion.span
          className="grid min-w-0 pl-[0.25em] [text-shadow:0_0_20px_rgb(255_255_255/0.1),0_4px_12px_rgb(0_0_0/0.6)]"
          style={{ scale: labelScale, x: labelX, y: labelY }}
        >
          {STATUSES.map((key) => (
            <motion.span
              key={key}
              aria-hidden={key !== status}
              className="col-start-1 row-start-1 min-w-0 overflow-x-clip text-center text-ellipsis whitespace-nowrap"
              initial={false}
              animate={
                key === status
                  ? { filter: "blur(0px)", opacity: 1, y: "0em" }
                  : { filter: "blur(4px)", opacity: 0, y: calm ? "0em" : "0.35em" }
              }
              transition={{ duration: key === status ? 0.35 : 0.18, ease: [0.16, 1, 0.3, 1] }}
            >
              {labels[key]}
            </motion.span>
          ))}
        </motion.span>
      </Button>
      <output className="sr-only">{status === "idle" || rehearsal ? "" : labels[status]}</output>
    </>
  );
};
