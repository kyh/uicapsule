"use client";

import type { ComponentProps } from "react";
import { cn } from "cn";
import { AnimatePresence, MotionConfig, motion, useTransform } from "motion/react";

import { VoiceRecorderDialRing } from "./dial-ring";
import { RecorderContext, useVoiceRecorder } from "./recorder-context";
import type { RecorderMessages } from "./recorder-context";
import { formatTimecode } from "./take";
import type { LevelSource, RecorderStatus } from "./take";
import { useRecorder } from "./use-recorder";

export { VoiceRecorderDialRing } from "./dial-ring";

export type { RecorderMessages } from "./recorder-context";

export type { LevelSource, RecorderStatus } from "./take";

const SANS = "[font-family:Inter,ui-sans-serif,system-ui,sans-serif]";
const MONO = "[font-family:'JetBrains_Mono','Roboto_Mono',ui-monospace,Menlo,monospace]";

const DEFAULT_MESSAGES: RecorderMessages = {
  idle: ["System idle.", "Ready for capture."],
  paused: ["Capture on hold.", "Resume to keep going."],
  recording: ["Secure link established.", "Capturing input stream..."],
  stopped: ["Capture stopped.", "Turn the dial to review."],
};

export interface VoiceRecorderDialProps {
  /** Controlled state. Leave it out to let the buttons own it. */
  status?: RecorderStatus;
  defaultStatus?: RecorderStatus;
  onStatusChange?: (status: RecorderStatus) => void;
  /** Review position in seconds once stopped; drive it from your player to follow playback. */
  position?: number;
  onPositionChange?: (position: number) => void;
  /** Loudness from 0 to 1, read every frame. Defaults to a simulated voice. */
  getLevel?: LevelSource;
  /** A live stream you already hold; its loudness wins over `getLevel`. */
  stream?: MediaStream;
  /** Seconds already on the tape at mount. */
  defaultElapsed?: number;
  /** Seconds the head takes to go once around the dial. */
  lapSeconds?: number;
  ticks?: number;
  /** How far the loudest tick reaches, in pixels. */
  reach?: number;
  /** How much the ring trembles with the live level, 0 to 1. */
  jitter?: number;
  accent?: string;
  surface?: string;
  ink?: string;
  muted?: string;
  unitLabel?: string;
  inputLabel?: string;
  statusLabel?: string;
  rateLabel?: string;
  messages?: Partial<RecorderMessages>;
}

export const VoiceRecorderDialHeader = ({
  className,
  children,
  unitLabel = "W - 01",
  inputLabel = "AUDIO_IN",
  ...props
}: ComponentProps<"div"> & Pick<VoiceRecorderDialProps, "inputLabel" | "unitLabel">) => {
  const { muted } = useVoiceRecorder();

  return (
    <div
      {...props}
      data-slot="voice-recorder-dial-header"
      className={cn(
        "flex w-full justify-between gap-4 p-6 text-[10px] tracking-[1px] whitespace-nowrap",
        MONO,
        className,
      )}
    >
      {children ?? (
        <>
          <span className="truncate" style={{ color: muted }}>
            {unitLabel}
          </span>
          <span className="truncate" style={{ color: muted }}>
            {inputLabel}
          </span>
        </>
      )}
    </div>
  );
};

export const VoiceRecorderDialStatus = ({
  className,
  statusLabel = "STATUS",
  ...props
}: Omit<ComponentProps<"div">, "children"> & Pick<VoiceRecorderDialProps, "statusLabel">) => {
  const { messages, muted, status } = useVoiceRecorder();
  const [first, second] = messages[status];

  return (
    <div
      {...props}
      data-slot="voice-recorder-dial-status"
      className={cn("flex flex-col gap-2", className)}
    >
      <span className={cn("text-[10px] tracking-[1px]", MONO)} style={{ color: muted }}>
        {statusLabel}
      </span>
      <output className="relative block h-10 text-sm leading-[1.4]">
        <AnimatePresence initial={false}>
          <motion.span
            key={status}
            className="absolute inset-0 block"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2, ease: [0.2, 0.8, 0.2, 1] }}
          >
            <span className="block truncate">{first}</span>
            <span className="block truncate">{second}</span>
          </motion.span>
        </AnimatePresence>
      </output>
    </div>
  );
};

export const VoiceRecorderDialTimecode = ({
  className,
  rateLabel = "44.1 kHz",
  ...props
}: Omit<ComponentProps<"div">, "children"> & Pick<VoiceRecorderDialProps, "rateLabel">) => {
  const { muted, shown } = useVoiceRecorder();
  const timecode = useTransform(shown, formatTimecode);

  return (
    <div
      {...props}
      data-slot="voice-recorder-dial-timecode"
      className={cn(
        "flex justify-between gap-4 border-t border-current/10 pt-4 text-[11px] tracking-[1px] whitespace-nowrap",
        MONO,
        className,
      )}
    >
      <motion.span role="timer" className="tabular-nums" style={{ color: muted }}>
        {timecode}
      </motion.span>
      <span className="truncate" style={{ color: muted }}>
        {rateLabel}
      </span>
    </div>
  );
};

export const VoiceRecorderDial = ({
  status: statusProp,
  defaultStatus = "idle",
  onStatusChange,
  position,
  onPositionChange,
  getLevel,
  stream,
  defaultElapsed = 0,
  lapSeconds = 12,
  ticks = 120,
  reach = 36,
  jitter = 0.5,
  accent = "#ff4444",
  surface = "#151619",
  ink = "#ffffff",
  muted = "#8e9299",
  unitLabel,
  inputLabel,
  statusLabel,
  rateLabel,
  messages,
  className,
  style,
  children,
  ...props
}: VoiceRecorderDialProps & Omit<ComponentProps<"div">, keyof VoiceRecorderDialProps>) => {
  const recorder = useRecorder({
    defaultElapsed,
    defaultStatus,
    getLevel,
    lapSeconds,
    onPositionChange,
    onStatusChange,
    position,
    status: statusProp,
    stream,
  });

  return (
    <MotionConfig reducedMotion="user">
      <RecorderContext
        value={{
          ...recorder,
          accent,
          ink,
          jitter,
          lapSeconds,
          messages: { ...DEFAULT_MESSAGES, ...messages },
          muted,
          reach,
          ticks,
        }}
      >
        <div
          data-slot="voice-recorder-dial"
          data-status={recorder.status}
          className={cn(
            "relative flex h-[520px] w-[380px] max-w-full flex-col items-center justify-between rounded-xl shadow-[0_20px_40px_rgb(0_0_0/0.15)] antialiased select-none",
            SANS,
            className,
          )}
          style={{ backgroundColor: surface, color: ink, ...style }}
          {...props}
        >
          {children ?? (
            <>
              <VoiceRecorderDialHeader unitLabel={unitLabel} inputLabel={inputLabel} />
              <VoiceRecorderDialRing />
              <div className="flex w-full flex-col gap-6 p-6 pb-8">
                <VoiceRecorderDialStatus statusLabel={statusLabel} />
                <VoiceRecorderDialTimecode rateLabel={rateLabel} />
              </div>
            </>
          )}
        </div>
      </RecorderContext>
    </MotionConfig>
  );
};
