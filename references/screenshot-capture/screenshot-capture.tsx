"use client";

import { useMemo, createContext, use, useCallback, useEffect, useRef, useState } from "react";
import type { ComponentProps, FC } from "react";
import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { cn } from "cn";
import { Camera } from "lucide-react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";

const SCREEN_WIDTH = 400;
const SCREEN_HEIGHT = 560;
const THUMB_INSET = 17;
const THUMB_BOTTOM = 30;
const DISMISS_OFFSET = 40;

export type ThumbnailCorner = "left" | "right";

interface SceneProps {
  eyebrow: string;
  title: string;
}

const Scene: FC<SceneProps> = ({ eyebrow, title }) => (
  <div className="absolute inset-0 overflow-hidden bg-[#ffe3b1] p-3 text-[#042f46]">
    <svg aria-hidden viewBox="0 0 376 536" className="size-full bg-[#ffa582]">
      <circle cx="253" cy="185" r="77" fill="#ffeaab" />
      <path
        fill="#df5640"
        d="M0 257L57 214L115 242L148 191L198 227L270 175L316 208L376 160V540H0Z"
      />
      <path
        fill="#fff3d0"
        d="M0 291L66 189L84 191L87 227L106 207L115 148L144 146L155 215L198 180L217 201L243 285L306 241L376 315V540H0Z"
      />
      <path
        fill="#276485"
        d="M0 350L66 189L80 263L106 207L95 284L135 161L144 146L155 215L140 266L198 180L184 239L211 205L233 278L301 250L357 308L376 301V540H0Z"
      />
      <path fill="#103d54" d="M0 280L127 372L376 275V540H0Z" />
      <path fill="#082837" d="M0 359Q160 428 376 332V540H0Z" />
      {Array.from({ length: 41 }, (_, n) => n * 10).map((x) => (
        <path
          key={x}
          transform={`translate(${x} ${391 + Math.sin(x / 80) * 36}) scale(${1 + Math.cos(x * 18) * 0.6})`}
          fill="#082837"
          d="M0 -60L-12 -20H-7L-17 5H17L7 -20H12Z"
        />
      ))}
      <path d="M-10 350L396 182M-10 345L396 177" stroke="#092939" strokeWidth="2" />
      <g transform="translate(272 233)">
        <path d="M0 0V26" stroke="#092939" strokeWidth="4" />
        <rect x="-24" y="20" width="48" height="38" rx="9" fill="#ff4726" />
        <path d="M-20 26H20V41H-20Z" fill="#082837" />
        <path d="M0 24V43" stroke="#ff4726" strokeWidth="3" />
      </g>
    </svg>
    <div className="absolute inset-x-4 top-10 text-center">
      <p className="text-sm font-semibold tracking-[.35em] uppercase">{eyebrow}</p>
      <h2 className="text-[76px] leading-none font-black tracking-[-.07em]">{title}</h2>
    </div>
  </div>
);

interface Shot {
  id: number;
}

export interface ScreenshotCaptureProps {
  /** Spring bounce of the shrink into the thumbnail. */
  bounce?: number;
  /** Corner the thumbnail docks in; it swipes away toward that edge. */
  corner?: ThumbnailCorner;
  /** Small label above the scene title. */
  eyebrow?: string;
  /** White flash on capture. */
  flash?: boolean;
  /** Hint shown while the thumbnail is on screen; empty hides it. */
  hint?: string;
  /** Copy on the capture button. */
  label?: string;
  /** How long the thumbnail lingers before leaving on its own. */
  lingerMs?: number;
  /** Color of the thumbnail's border. */
  ringColor?: string;
  /** Travel poster title. */
  title?: string;
  /** Thumbnail size as a fraction of the screen. */
  thumbScale?: number;
}

const ScreenshotCaptureContext = createContext<{
  capture: () => void;
  label: string;
  eyebrow: string;
  title: string;
  shot: Shot | null;
  setShot: (next: Shot | null) => void;
  side: number;
  thumbX: number;
  thumbY: number;
  thumbScale: number;
  bounce: number;
  ringColor: string;
} | null>(null);

const useScreenshotCapture = () => {
  const context = use(ScreenshotCaptureContext);

  if (!context) {
    throw new Error("ScreenshotCapture parts must be used within ScreenshotCapture.");
  }

  return context;
};

export const ScreenshotCapture = ({
  children,
  bounce = 0.22,
  corner = "left",
  eyebrow = "Alta Pusteria",
  flash = true,
  hint = "Swipe the print away",
  label = "Screenshot",
  lingerMs = 4500,
  ringColor = "#ffffff",
  title = "Dolomiti",
  thumbScale = 0.2,
  className,
  ...props
}: ScreenshotCaptureProps & Omit<ComponentProps<"div">, keyof ScreenshotCaptureProps>) => {
  const [flashKey, setFlashKey] = useState(0);
  const [shot, setShot] = useState<Shot | null>(null);
  const nextIdRef = useRef(1);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timerRef.current !== null && timerRef.current !== 0) {
        clearTimeout(timerRef.current);
      }
    },
    [],
  );

  const side = corner === "left" ? -1 : 1;
  const thumbX = side * ((SCREEN_WIDTH * (1 - thumbScale)) / 2 - THUMB_INSET);
  const thumbY = (SCREEN_HEIGHT * (1 - thumbScale)) / 2 - THUMB_BOTTOM;

  const capture = useCallback(() => {
    const id = nextIdRef.current;
    nextIdRef.current += 1;
    setFlashKey(id);
    setShot({ id });

    if (timerRef.current !== null && timerRef.current !== 0) {
      clearTimeout(timerRef.current);
    }

    timerRef.current = setTimeout(() => {
      setShot(null);
    }, lingerMs);
  }, [lingerMs]);

  const context = useMemo(
    () => ({
      capture,
      label,
      eyebrow,
      title,
      shot,
      setShot,
      side,
      thumbX,
      thumbY,
      thumbScale,
      bounce,
      ringColor,
    }),
    [
      capture,
      label,
      eyebrow,
      title,
      shot,
      setShot,
      side,
      thumbX,
      thumbY,
      thumbScale,
      bounce,
      ringColor,
    ],
  );

  return (
    <MotionConfig reducedMotion="user">
      <div
        {...props}
        data-slot="screenshot-capture"
        className={cn(
          "relative overflow-hidden w-[400px] h-[560px] rounded-xl shadow-2xl",
          className,
        )}
      >
        <ScreenshotCaptureContext value={context}>
          {children ?? (
            <>
              <ScreenshotCaptureSurface />
              <ScreenshotCaptureTrigger />
            </>
          )}

          <AnimatePresence>
            {flash && flashKey > 0 && (
              <motion.div
                key={flashKey}
                aria-hidden
                initial={{ opacity: 0.95 }}
                animate={{ opacity: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.45, ease: "easeOut" }}
                className="pointer-events-none absolute inset-0 z-30 bg-white"
              />
            )}
          </AnimatePresence>

          <AnimatePresence>
            {shot && hint !== "" && (
              <motion.p
                key="hint"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="pointer-events-none absolute inset-x-0 bottom-[100px] z-10 text-center text-xs text-white/75"
              >
                {hint}
              </motion.p>
            )}
          </AnimatePresence>
        </ScreenshotCaptureContext>
      </div>
    </MotionConfig>
  );
};

export const ScreenshotCaptureTrigger = ({
  className,
  children,
  ...props
}: ComponentProps<"button">) => {
  const { capture, label } = useScreenshotCapture();

  return (
    <ButtonPrimitive
      {...props}
      data-slot="screenshot-capture-trigger"
      type="button"
      onClick={(event) => {
        props.onClick?.(event);

        if (!event.defaultPrevented) {
          capture();
        }
      }}
      className={cn(
        "absolute bottom-10 left-1/2 -translate-x-1/2 z-10 flex items-center gap-2 rounded-full bg-white/12 px-4 py-2.5 text-[13px] font-medium text-white backdrop-blur-xl ring-1 ring-white/20 transition-colors hover:bg-white/20",
        className,
      )}
      render={<motion.button whileTap={{ scale: 0.92 }} />}
    >
      {children ?? (
        <>
          <Camera className="size-4" />
          {label}
        </>
      )}
    </ButtonPrimitive>
  );
};

export const ScreenshotCaptureSurface = ({
  className,
  children,
  ...props
}: ComponentProps<"div">) => {
  const { eyebrow, title, shot, setShot, side, thumbX, thumbY, thumbScale, bounce, ringColor } =
    useScreenshotCapture();

  const content = children ?? <Scene eyebrow={eyebrow} title={title} />;

  return (
    <div
      {...props}
      data-slot="screenshot-capture-surface"
      className={cn("absolute inset-0", className)}
    >
      {content}{" "}
      <AnimatePresence>
        {shot && (
          <motion.div
            key={shot.id}
            data-slot="screenshot-capture-thumbnail"
            drag="x"
            dragConstraints={{ left: thumbX, right: thumbX }}
            dragElastic={side < 0 ? { left: 0.9, right: 0.05 } : { left: 0.05, right: 0.9 }}
            onDragEnd={(_, info) => {
              if (info.offset.x * side > DISMISS_OFFSET) {
                setShot(null);
              }
            }}
            initial={{ borderRadius: 12, scale: 1, x: 0, y: 0 }}
            animate={{ borderRadius: 14, scale: thumbScale, x: thumbX, y: thumbY }}
            exit={{ opacity: 0, transition: { duration: 0.25, ease: "easeIn" }, x: side * 420 }}
            transition={{ bounce, delay: 0.12, duration: 0.65, type: "spring" }}
            style={{ boxShadow: `0 0 0 10px ${ringColor}, 0 25px 50px -12px rgb(0 0 0 / 0.8)` }}
            className="absolute inset-0 z-20 cursor-grab overflow-hidden active:cursor-grabbing"
          >
            {content}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
