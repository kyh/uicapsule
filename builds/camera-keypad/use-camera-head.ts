import { useEffect, useEffectEvent, useMemo, useReducer, useRef } from "react";
import type { KeyboardEvent as ReactKeyboardEvent } from "react";
import { motionValue, useMotionValue, useReducedMotion, useSpring } from "motion/react";

import type { Shot } from "./keypad-context";
import {
  AXES,
  clampAxis,
  describePose,
  HOME,
  isMoveKey,
  KEY_MOVES,
  pushAxis,
  samePose,
} from "./pose";
import type { KeyId, LivePose, Pose } from "./pose";
import { useAutoTour } from "./use-auto-tour";

const noop = () => null;

const RAMP_MS = 260;

const SHORTCUTS = new Map<string, KeyId>([
  ["ArrowDown", "down"],
  ["ArrowLeft", "left"],
  ["ArrowRight", "right"],
  ["ArrowUp", "up"],
  ["+", "zoomIn"],
  ["=", "zoomIn"],
  ["-", "zoomOut"],
  ["[", "focusNear"],
  ["]", "focusFar"],
  ["0", "center"],
]);

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || target.matches("input, select, textarea"));

const hasModifier = (event: KeyboardEvent | ReactKeyboardEvent) =>
  event.altKey || event.ctrlKey || event.metaKey;

interface KeypadState {
  announcement: string;
  held: readonly KeyId[];
  saveCount: number;
  saved: Pose | null;
  shot: Shot | null;
  yielded: boolean;
}

type KeypadAction =
  | { type: "announced"; text: string }
  | { type: "pressed"; key: KeyId }
  | { type: "released"; key: KeyId }
  | { type: "releasedAll" }
  | { type: "saved"; pose: Pose }
  | { type: "shot"; pose: LivePose }
  | { type: "touched" }
  | { type: "wentIdle" };

const INITIAL: KeypadState = {
  announcement: "",
  held: [],
  saveCount: 0,
  saved: null,
  shot: null,
  yielded: false,
};

const reduce = (state: KeypadState, action: KeypadAction) => {
  switch (action.type) {
    case "announced": {
      return { ...state, announcement: action.text };
    }

    case "pressed": {
      return state.held.includes(action.key)
        ? state
        : { ...state, held: [...state.held, action.key] };
    }

    case "released": {
      return state.held.includes(action.key)
        ? { ...state, held: state.held.filter((key) => key !== action.key) }
        : state;
    }

    case "releasedAll": {
      return { ...state, held: [] };
    }

    case "saved": {
      return { ...state, saveCount: state.saveCount + 1, saved: action.pose };
    }

    case "shot": {
      return { ...state, shot: { id: (state.shot?.id ?? 0) + 1, pose: action.pose } };
    }

    case "touched": {
      return state.yielded ? state : { ...state, yielded: true };
    }

    case "wentIdle": {
      return { ...state, yielded: false };
    }

    default: {
      return state;
    }
  }
};

const useAxis = (initial: number, smoothing: number, instant: boolean) => {
  const target = useMotionValue(initial);
  const sprung = useSpring(target, { bounce: 0.12, visualDuration: smoothing });

  return { target, value: instant ? target : sprung };
};

const readPose = (pose: LivePose) => ({
  focus: pose.focus.get(),
  pan: pose.pan.get(),
  tilt: pose.tilt.get(),
  zoom: pose.zoom.get(),
});

const freezePose = (pose: LivePose) => ({
  focus: motionValue(pose.focus.get()),
  pan: motionValue(pose.pan.get()),
  tilt: motionValue(pose.tilt.get()),
  zoom: motionValue(pose.zoom.get()),
});

interface CameraHeadOptions {
  autoPlay: boolean;
  globalKeys: boolean;
  idleDelay: number;
  onPoseChange?: (pose: Pose) => void;
  onSnapshot?: (pose: Pose) => void;
  repeatDelay: number;
  smoothing: number;
  speed: number;
}

/** Owns the camera: which keys are down, where the head is heading and what it remembers. */
export const useCameraHead = ({
  autoPlay,
  globalKeys,
  idleDelay,
  onPoseChange,
  onSnapshot,
  repeatDelay,
  smoothing,
  speed,
}: CameraHeadOptions) => {
  const reduceMotion = useReducedMotion() ?? false;
  const [state, dispatch] = useReducer(reduce, INITIAL);
  const { announcement, held, saveCount, saved, shot, yielded } = state;
  const pressedAt = useRef(new Map<KeyId, number>());
  const tourKeys = useRef(new Set<KeyId>());
  const idleTimer = useRef(0);

  const focus = useAxis(HOME.focus, smoothing, reduceMotion);
  const pan = useAxis(HOME.pan, smoothing, reduceMotion);
  const tilt = useAxis(HOME.tilt, smoothing, reduceMotion);
  const zoom = useAxis(HOME.zoom, smoothing, reduceMotion);

  const target = useMemo(
    () => ({ focus: focus.target, pan: pan.target, tilt: tilt.target, zoom: zoom.target }),
    [focus.target, pan.target, tilt.target, zoom.target],
  );

  const pose = useMemo(
    () => ({ focus: focus.value, pan: pan.value, tilt: tilt.value, zoom: zoom.value }),
    [focus.value, pan.value, tilt.value, zoom.value],
  );

  const move = (key: KeyId, amount: number) => {
    if (!isMoveKey(key)) {
      return;
    }

    const { axis, direction } = KEY_MOVES[key];
    const reach = axis === "pan" || axis === "tilt" ? 2 ** (-0.8 * target.zoom.get()) : 1;

    target[axis].set(pushAxis(axis, target[axis].get() + direction * amount * reach));
  };

  const settle = () => {
    for (const axis of AXES) {
      target[axis].set(clampAxis(axis, target[axis].get()));
    }

    onPoseChange?.(readPose(target));
  };

  const goTo = (next: Pose) => {
    for (const axis of AXES) {
      target[axis].set(next[axis]);
    }

    onPoseChange?.(next);
  };

  const press = (key: KeyId) => {
    if (pressedAt.current.has(key)) {
      return;
    }

    pressedAt.current.set(key, performance.now());
    dispatch({ key, type: "pressed" });

    if (isMoveKey(key)) {
      move(key, KEY_MOVES[key].tap);
    }
  };

  const release = (key: KeyId) => {
    if (!pressedAt.current.delete(key)) {
      return;
    }

    dispatch({ key, type: "released" });

    if (isMoveKey(key)) {
      settle();
    }
  };

  const activate = (key: KeyId) => {
    if (key === "center") {
      const recalled = saved && !samePose(readPose(target), saved) ? saved : HOME;

      goTo(recalled);
      dispatch({ text: describePose(recalled), type: "announced" });
    } else if (key === "save") {
      dispatch({ pose: readPose(target), type: "saved" });
      dispatch({ text: "Position saved", type: "announced" });
    } else if (key === "snapshot") {
      dispatch({ pose: freezePose(pose), type: "shot" });
      dispatch({ text: "Snapshot taken", type: "announced" });
      onSnapshot?.(readPose(target));
    }
  };

  const nudge = (key: KeyId) => {
    if (isMoveKey(key)) {
      move(key, KEY_MOVES[key].tap);
      settle();
      dispatch({ text: describePose(readPose(target)), type: "announced" });
    }
  };

  const releaseTourKey = (key: KeyId) => {
    if (tourKeys.current.delete(key)) {
      release(key);
    }
  };

  const touch = () => {
    for (const key of tourKeys.current) {
      releaseTourKey(key);
    }

    window.clearTimeout(idleTimer.current);
    idleTimer.current = window.setTimeout(() => {
      dispatch({ type: "wentIdle" });
    }, idleDelay * 1000);
    dispatch({ type: "touched" });
  };

  const drive = useEffectEvent((now: number, delta: number) => {
    for (const key of held) {
      const since = now - (pressedAt.current.get(key) ?? now) - repeatDelay;

      if (since > 0 && isMoveKey(key)) {
        move(key, KEY_MOVES[key].rate * speed * delta * Math.min(1, since / RAMP_MS));
      }
    }
  });

  const driving = held.some(isMoveKey);

  useEffect(() => {
    if (!driving) {
      return noop;
    }

    let last = performance.now();
    let request = 0;

    const tick = (now: number) => {
      drive(now, Math.min(0.05, Math.max(0, now - last) / 1000));
      last = now;
      request = window.requestAnimationFrame(tick);
    };

    request = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(request);
    };
  }, [driving]);

  const onShortcutDown = (event: KeyboardEvent | ReactKeyboardEvent) => {
    const key = SHORTCUTS.get(event.key);

    if (!key || event.defaultPrevented || hasModifier(event) || isTyping(event.target)) {
      return;
    }

    event.preventDefault();

    if (event.repeat) {
      return;
    }

    touch();
    press(key);

    if (!isMoveKey(key)) {
      activate(key);
    }
  };

  const onShortcutUp = (event: KeyboardEvent | ReactKeyboardEvent) => {
    const key = SHORTCUTS.get(event.key);

    if (key && pressedAt.current.has(key)) {
      release(key);
      dispatch({ text: describePose(readPose(target)), type: "announced" });
    }
  };

  const onWindowDown = useEffectEvent(onShortcutDown);

  const onWindowUp = useEffectEvent(onShortcutUp);

  const onWindowBlur = useEffectEvent(() => {
    pressedAt.current.clear();
    dispatch({ type: "releasedAll" });
    settle();
  });

  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      onWindowDown(event);
    };

    const up = (event: KeyboardEvent) => {
      onWindowUp(event);
    };

    const blur = () => {
      onWindowBlur();
    };

    window.addEventListener("blur", blur);
    window.addEventListener("keyup", up);

    if (globalKeys) {
      window.addEventListener("keydown", down);
    }

    return () => {
      window.removeEventListener("blur", blur);
      window.removeEventListener("keyup", up);
      window.removeEventListener("keydown", down);
    };
  }, [globalKeys]);

  useEffect(
    () => () => {
      window.clearTimeout(idleTimer.current);
    },
    [],
  );

  useAutoTour({
    enabled: autoPlay && !yielded && !reduceMotion,
    onPress: (key) => {
      tourKeys.current.add(key);
      press(key);

      if (key === "center") {
        goTo(HOME);
      } else if (!isMoveKey(key)) {
        activate(key);
      }
    },
    onRelease: releaseTourKey,
  });

  return {
    activate,
    held,
    message: yielded ? announcement : "",
    nudge,
    pose,
    press,
    reduceMotion,
    release,
    rootHandlers: {
      onKeyDown: globalKeys ? undefined : onShortcutDown,
      onKeyDownCapture: touch,
      onPointerDownCapture: touch,
    },
    saveCount,
    saved,
    shot,
  };
};
