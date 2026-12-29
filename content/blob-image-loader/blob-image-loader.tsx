"use client";

import { useEffect, useReducer, useRef } from "react";
import type { ComponentProps, CSSProperties } from "react";
import { Button } from "@base-ui/react/button";
import { Progress } from "@base-ui/react/progress";
import { cn } from "cn";
import { RotateCw } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { BlobVeil } from "./blob-veil";
import type { BlobLookProps } from "./blob-veil";

export interface BlobImageLoaderProps extends BlobLookProps {
  /** The finished picture. Leave it out until it exists. */
  src?: string;
  alt?: string;
  /** 0 to 100, or null when the length is unknown: the picture then opens as soon as it loads. */
  progress?: number | null;
  /** Current status line. Left out, the lines in `messages` take turns. */
  status?: string;
  messages?: string[];
  /** Accessible name of the progress bar. */
  label?: string;
  /** Announced once the picture is showing. */
  readyLabel?: string;
  failedLabel?: string;
  regenerateLabel?: string;
  /** Shows the regenerate button on a finished or failed picture. */
  onRegenerate?: () => void;
}

const MESSAGES = [
  "Weaving neural threads...",
  "Mixing color palettes...",
  "Consulting the muse...",
  "Polishing pixels...",
  "Adding magic dust...",
  "Almost ready...",
];

const MESSAGE_INTERVAL = 2400;

interface LoaderState {
  loaded?: string;
  failed?: string;
  shown?: string;
  covered: boolean;
  turn: number;
}

type LoaderEvent =
  | { type: "loaded" | "failed"; src: string }
  | { type: "uncovered" | "covered" | "turned" };

const START: LoaderState = { covered: true, turn: 0 };

const reduce = (state: LoaderState, action: LoaderEvent) => {
  if (action.type === "loaded") {
    return {
      ...state,
      failed: undefined,
      loaded: action.src,
      shown: state.covered ? action.src : state.shown,
    };
  }

  if (action.type === "failed") {
    return { ...state, failed: action.src };
  }

  if (action.type === "uncovered") {
    return { ...state, covered: false };
  }

  return action.type === "covered"
    ? { ...state, covered: true, shown: state.loaded, turn: 0 }
    : { ...state, turn: state.turn + 1 };
};

const useReveal = (src: string | undefined, waiting: boolean) => {
  const [state, dispatch] = useReducer(reduce, START);
  const open = !waiting && src !== undefined && state.shown === src;

  useEffect(() => {
    if (open) {
      dispatch({ type: "uncovered" });
    }
  }, [open]);

  useEffect(() => {
    if (src === undefined) {
      return () => null;
    }

    let current = true;
    const picture = new Image();

    const settle = (type: "loaded" | "failed") => {
      if (current) {
        dispatch({ src, type });
      }
    };

    picture.addEventListener("load", () => {
      settle("loaded");
    });

    picture.addEventListener("error", () => {
      settle("failed");
    });

    picture.src = src;

    return () => {
      current = false;
    };
  }, [src]);

  return {
    broken: !waiting && src !== undefined && state.failed === src,
    dispatch,
    covered: state.covered,
    open,
    shown: state.shown,
    turn: state.turn,
  };
};

const pickMessage = (messages: string[], progress: number | null, turn: number) => {
  const last = messages.length - 1;
  const step = progress === null ? turn % messages.length : (progress / 100) * messages.length;

  return messages.at(Math.min(Math.floor(step), last)) ?? "";
};

interface StatusProps {
  status?: string;
  messages?: string[];
  label?: string;
  progress: number | null;
  turn: number;
  stalled: boolean;
  hidden: boolean;
}

const LoaderStatus = ({
  status,
  messages = MESSAGES,
  label = "Generating image",
  progress,
  turn,
  stalled,
  hidden,
}: StatusProps) => {
  const line = status ?? pickMessage(messages, progress, turn);
  const calm = useReducedMotion() === true;

  return (
    <Progress.Root
      data-slot="blob-image-loader-progress"
      value={progress}
      aria-label={label}
      aria-hidden={hidden}
      getAriaValueText={(formatted) => (progress === null ? line : `${formatted}, ${line}`)}
      className="pointer-events-none absolute inset-x-[10%] bottom-10 flex flex-col gap-3 text-center transition-[opacity,translate] duration-500 group-data-complete/loader:translate-y-3 group-data-complete/loader:opacity-0 group-data-complete/loader:duration-200 motion-reduce:translate-y-0"
    >
      <span className="grid h-5 place-items-center text-sm leading-5 font-medium tracking-[0.02em]">
        <AnimatePresence initial={false}>
          <motion.span
            key={line}
            className="col-start-1 row-start-1 max-w-full truncate"
            initial={{ filter: "blur(4px)", opacity: 0, y: calm ? 0 : 10 }}
            animate={{ filter: "blur(0px)", opacity: 1, y: 0 }}
            exit={{
              filter: "blur(4px)",
              opacity: 0,
              transition: { duration: 0.14 },
              y: calm ? 0 : -8,
            }}
            transition={{ bounce: 0, type: "spring", visualDuration: 0.4 }}
          >
            {line}
          </motion.span>
        </AnimatePresence>
      </span>
      <Progress.Track className="relative h-1 overflow-hidden rounded-full bg-white/10">
        <Progress.Indicator
          className={cn(
            "h-full rounded-full transition-[translate] duration-300 ease-linear data-indeterminate:w-2/5",
            stalled && "opacity-40",
            progress === 0 && "duration-0",
            progress !== null && "bg-(--blob)",
          )}
          render={(indicator, { status: phase }) =>
            phase === "indeterminate" ? (
              <div {...indicator}>
                <motion.div
                  className="size-full rounded-full bg-(--blob)"
                  animate={calm ? { opacity: [1, 0.4] } : { x: ["-100%", "250%"] }}
                  transition={{
                    duration: calm ? 1.2 : 1.5,
                    ease: "easeInOut",
                    repeat: Infinity,
                    repeatType: calm ? "reverse" : "loop",
                  }}
                />
              </div>
            ) : (
              <div
                {...indicator}
                style={{ translate: `${Math.min(progress ?? 0, 100) - 100}% 0`, width: "100%" }}
              />
            )
          }
        />
      </Progress.Track>
    </Progress.Root>
  );
};

interface AnnouncementProps {
  open: boolean;
  label?: string;
}

const Announcement = ({ open, label = "Image ready" }: AnnouncementProps) => (
  <output className="sr-only">{open ? label : null}</output>
);

interface ActionProps {
  label?: string;
  raised: boolean;
  onPress: () => void;
}

const LoaderAction = ({ label = "Regenerate", raised, onPress }: ActionProps) => {
  const calm = useReducedMotion() === true;

  return (
    <motion.div
      className={cn(
        "absolute inset-x-0 flex justify-center",
        raised ? "bottom-[104px]" : "bottom-7",
      )}
      initial={{ opacity: 0, scale: 0.8, y: calm ? 0 : 16 }}
      animate={{
        opacity: 1,
        scale: 1,
        transition: {
          bounce: 0.35,
          delay: calm ? 0 : 0.75,
          type: "spring",
          visualDuration: 0.4,
        },
        y: 0,
      }}
      exit={{ opacity: 0, scale: 0.85, transition: { duration: 0.14 } }}
    >
      <Button
        data-slot="blob-image-loader-regenerate"
        className="group/button flex h-10 cursor-pointer items-center gap-2 rounded-full bg-black/55 pr-4 pl-3.5 text-sm font-medium tracking-[0.01em] shadow-[inset_0_0_0_1px_rgb(255_255_255/0.18),0_4px_16px_rgb(0_0_0/0.25)] outline-0 backdrop-blur-md transition-[scale,background-color] duration-150 hover:bg-black/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white active:scale-95"
        onClick={onPress}
      >
        <RotateCw
          aria-hidden
          className="size-4 transition-[rotate] duration-500 ease-[cubic-bezier(0.34,1.56,0.64,1)] group-hover/button:rotate-90 motion-reduce:transition-none"
        />
        {label}
      </Button>
    </motion.div>
  );
};

interface AccentStyle extends CSSProperties {
  "--blob": string;
  "--backdrop": string;
}

export const BlobImageLoader = ({
  src,
  alt = "",
  progress = null,
  status,
  messages,
  label,
  readyLabel,
  failedLabel = "That one didn't load",
  regenerateLabel,
  onRegenerate,
  color = "#ff007a",
  backdrop = "#000000",
  size,
  speed,
  viscosity,
  gloss,
  sparks,
  splash,
  grid,
  className,
  style,
  ...props
}: BlobImageLoaderProps & Omit<ComponentProps<"div">, keyof BlobImageLoaderProps | "ref">) => {
  const rootRef = useRef<HTMLDivElement>(null);
  const waiting = progress !== null && progress < 100;
  const { broken, covered, dispatch, open, shown, turn } = useReveal(src, waiting);
  const accent: AccentStyle = { "--backdrop": backdrop, "--blob": color, ...style };
  const untimed = progress === null && status === undefined && !open;

  useEffect(() => {
    if (!untimed) {
      return () => null;
    }

    const timer = window.setInterval(() => {
      dispatch({ type: "turned" });
    }, MESSAGE_INTERVAL);

    return () => {
      window.clearInterval(timer);
    };
  }, [dispatch, untimed]);

  return (
    <div
      ref={rootRef}
      tabIndex={-1}
      data-slot="blob-image-loader"
      data-loading={open ? undefined : ""}
      data-complete={open ? "" : undefined}
      aria-busy={!open && !broken}
      className={cn(
        "group/loader relative isolate aspect-4/5 w-[360px] max-w-full overflow-hidden rounded-[32px] bg-(--backdrop) font-[Inter,ui-sans-serif,system-ui,sans-serif] text-white shadow-[0_20px_50px_rgb(0_0_0/0.5),0_0_0_1px_rgb(255_255_255/0.1)] outline-0 select-none",
        className,
      )}
      {...props}
      style={accent}
    >
      {shown === undefined ? null : (
        <img
          data-slot="blob-image-loader-image"
          src={shown}
          alt={alt}
          aria-hidden={!open}
          draggable={false}
          className={cn("absolute inset-0 size-full object-cover", covered && "opacity-0")}
        />
      )}
      <BlobVeil
        backdrop={backdrop}
        color={color}
        gloss={gloss}
        grid={grid}
        open={open}
        size={size}
        sparks={sparks}
        speed={speed}
        splash={splash}
        viscosity={viscosity}
        onCovered={() => {
          dispatch({ type: "covered" });
        }}
      />
      <LoaderStatus
        hidden={open}
        label={label}
        messages={messages}
        progress={progress}
        stalled={broken}
        status={broken ? failedLabel : status}
        turn={turn}
      />
      <Announcement label={broken ? failedLabel : readyLabel} open={open || broken} />
      <AnimatePresence>
        {(open || broken) && onRegenerate ? (
          <LoaderAction
            label={regenerateLabel}
            raised={broken}
            onPress={() => {
              rootRef.current?.focus({ preventScroll: true });
              onRegenerate();
            }}
          />
        ) : null}
      </AnimatePresence>
    </div>
  );
};
