import { useEffect, useReducer } from "react";

import type { DitherUploadFile } from "./dither-upload";

interface UploadState {
  elapsed: number;
  failedOnce: boolean;
  file: DitherUploadFile | null;
  progress: number;
  rate: number;
  status: "done" | "failed" | "idle" | "uploading";
}

type UploadAction =
  | { dimensions: string; src: string; type: "describe" }
  | { file: DitherUploadFile; type: "start" }
  | { dt: number; duration: number; failAt: number; type: "tick" }
  | { type: "clear" }
  | { type: "retry" };

const idle: UploadState = {
  elapsed: 0,
  failedOnce: false,
  file: null,
  progress: 0,
  rate: 0,
  status: "idle",
};

const uploadReducer = (state: UploadState, action: UploadAction) => {
  switch (action.type) {
    case "start": {
      const started: UploadState = { ...idle, file: action.file, status: "uploading" };

      return started;
    }

    case "describe": {
      return state.file?.src === action.src
        ? { ...state, file: { ...state.file, dimensions: action.dimensions } }
        : state;
    }

    case "tick": {
      if (state.status !== "uploading" || !state.file) {
        return state;
      }

      const elapsed = state.elapsed + action.dt;

      const surge =
        (0.5 + 0.5 * Math.sin(elapsed * 2.3)) * (0.5 + 0.5 * Math.sin(elapsed * 0.9 + 1));

      const rate = (state.file.size / action.duration) * 1.15 * (0.7 + 0.6 * surge);
      const progress = Math.min(1, state.progress + (rate * action.dt) / state.file.size);

      if (!state.failedOnce && action.failAt > 0 && progress >= action.failAt) {
        const failed: UploadState = {
          ...state,
          elapsed,
          failedOnce: true,
          progress: action.failAt,
          rate: 0,
          status: "failed",
        };

        return failed;
      }

      const next: UploadState = {
        ...state,
        elapsed,
        progress,
        rate,
        status: progress >= 1 ? "done" : "uploading",
      };

      return next;
    }

    case "retry": {
      const resumed: UploadState = { ...state, status: "uploading" };

      return state.status === "failed" ? resumed : state;
    }

    case "clear": {
      return idle;
    }

    default: {
      return state;
    }
  }
};

export const useSimulatedUpload = (duration: number, failAt: number) => {
  const [state, dispatch] = useReducer(uploadReducer, idle);

  useEffect(() => {
    if (state.status !== "uploading") {
      return () => null;
    }

    let frame = 0;
    let last = performance.now();

    const tick = (now: number) => {
      dispatch({ dt: Math.min(0.05, (now - last) / 1000), duration, failAt, type: "tick" });
      last = now;
      frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(frame);
    };
  }, [duration, failAt, state.status]);

  return [state, dispatch] as const;
};
