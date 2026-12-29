import { createContext, use } from "react";

import type { useRecorder } from "./use-recorder";
import type { RecorderStatus } from "./take";

/** Two lines of status copy for each state. */
export type RecorderMessages = Record<RecorderStatus, readonly [string, string]>;

export interface RecorderContextValue extends ReturnType<typeof useRecorder> {
  accent: string;
  ink: string;
  jitter: number;
  lapSeconds: number;
  messages: RecorderMessages;
  muted: string;
  reach: number;
  ticks: number;
}

export const RecorderContext = createContext<RecorderContextValue | null>(null);

export const useVoiceRecorder = () => {
  const context = use(RecorderContext);

  if (!context) {
    throw new Error("VoiceRecorderDial parts must be used within VoiceRecorderDial.");
  }

  return context;
};
