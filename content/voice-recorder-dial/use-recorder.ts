import { useEffect, useReducer, useRef } from "react";
import { useAnimationFrame, useMotionValue, useReducedMotion } from "motion/react";

import type { LevelSource, RecorderStatus, Take } from "./take";
import { createTake, extendTake, simulateLevel } from "./take";

const noop = () => null;

const HEAD_FOLLOW = 9;
const GRABBED_FOLLOW = 40;
const VOICE_GAIN = 3.2;

const useStreamLevel = (stream: MediaStream | undefined) => {
  const readRef = useRef<LevelSource | null>(null);

  useEffect(() => {
    if (!stream) {
      return noop;
    }

    const audio = new AudioContext();
    const analyser = audio.createAnalyser();
    analyser.fftSize = 1024;
    audio.createMediaStreamSource(stream).connect(analyser);
    const wave = new Float32Array(analyser.fftSize);

    readRef.current = () => {
      if (audio.state === "suspended") {
        void audio.resume();
      }

      analyser.getFloatTimeDomainData(wave);
      let power = 0;

      for (const value of wave) {
        power += value * value;
      }

      return Math.min(1, Math.sqrt(power / wave.length) * VOICE_GAIN);
    };

    return () => {
      readRef.current = null;
      void audio.close();
    };
  }, [stream]);

  return readRef;
};

interface RecorderState {
  position: number | null;
  status: RecorderStatus;
}

type RecorderAction =
  | { type: "seek"; position: number }
  | { type: "status"; status: RecorderStatus };

const recorderReducer = (state: RecorderState, action: RecorderAction) =>
  action.type === "seek"
    ? { ...state, position: action.position }
    : { position: null, status: action.status };

interface RecorderOptions {
  defaultElapsed: number;
  defaultStatus: RecorderStatus;
  getLevel?: LevelSource;
  lapSeconds: number;
  onPositionChange?: (position: number) => void;
  onStatusChange?: (status: RecorderStatus) => void;
  position?: number;
  status?: RecorderStatus;
  stream?: MediaStream;
}

interface Deck {
  grabbed: boolean;
  now: number | null;
  slack: number;
  status: RecorderStatus;
  take: Take | null;
}

const startsFresh = (from: RecorderStatus, to: RecorderStatus) =>
  to === "idle" || (to === "recording" && from !== "paused");

export const useRecorder = ({
  defaultElapsed,
  defaultStatus,
  getLevel,
  lapSeconds,
  onPositionChange,
  onStatusChange,
  position: positionProp,
  status: statusProp,
  stream,
}: RecorderOptions) => {
  const [state, dispatch] = useReducer(recorderReducer, {
    position: null,
    status: statusProp ?? defaultStatus,
  });

  const status = statusProp ?? state.status;
  const position = positionProp ?? state.position;

  if (state.status !== status) {
    dispatch({ status, type: "status" });
  }

  const reduceMotion = useReducedMotion() ?? false;
  const streamLevelRef = useStreamLevel(stream);
  const deckRef = useRef<Deck>({ grabbed: false, now: null, slack: 0, status, take: null });
  const elapsed = useMotionValue(status === "idle" ? 0 : defaultElapsed);
  const shown = useMotionValue(elapsed.get());
  const level = useMotionValue(0);
  const turn = useMotionValue(0);

  useAnimationFrame((now) => {
    const deck = deckRef.current;
    const delta = deck.now === null ? 0 : (now - deck.now) / 1000;

    const levelAt: LevelSource = (seconds) =>
      streamLevelRef.current?.(seconds) ?? getLevel?.(seconds) ?? simulateLevel(seconds);

    deck.now = now;
    deck.take ??= createTake(status === "idle" ? 0 : defaultElapsed, simulateLevel);

    if (deck.status !== status) {
      const wrapped = ((turn.get() % 360) + 360) % 360;

      if (startsFresh(deck.status, status)) {
        deck.take = createTake(0, levelAt);
        deck.slack = wrapped > 180 ? wrapped - 360 : wrapped;
      }

      turn.jump(wrapped);
      deck.status = status;
    }

    const { take } = deck;

    if (status === "recording") {
      extendTake(take, delta, levelAt);
    }

    const played = Math.min(position ?? take.seconds, take.seconds);
    const follow = deck.grabbed ? GRABBED_FOLLOW : HEAD_FOLLOW;
    const ease = reduceMotion ? 0 : Math.exp(-delta * follow);

    level.set(status === "recording" ? levelAt(take.seconds) : 0);
    elapsed.set(take.seconds);
    shown.set(status === "stopped" ? played : take.seconds);

    if (status === "stopped") {
      const target = take.seconds > 0 ? (played / take.seconds) * 360 : 360;
      turn.set(target + (turn.get() - target) * ease);
    } else {
      deck.slack *= ease;
      turn.set((take.seconds / lapSeconds) * 360 + deck.slack);
    }
  });

  return {
    deckRef,
    elapsed,
    level,
    position,
    seek: (next: number) => {
      dispatch({ position: next, type: "seek" });
      onPositionChange?.(next);
    },
    setStatus: (next: RecorderStatus) => {
      if (statusProp === undefined) {
        dispatch({ status: next, type: "status" });
      }

      onStatusChange?.(next);
    },
    shown,
    status,
    turn,
  };
};
