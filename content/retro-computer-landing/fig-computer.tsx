"use client";

import {
  useEffect,
  useEffectEvent,
  useImperativeHandle,
  useReducer,
  useRef,
  useState,
} from "react";
import type { ComponentProps, Ref } from "react";
import { flushSync } from "react-dom";
import { Button } from "@base-ui/react/button";
import { motion, useReducedMotion } from "motion/react";
import { cn } from "cn";

import { FigFloppy } from "./fig-floppy";
import { FigKeyboard, keyIdFor, useKeyPresses } from "./fig-keyboard";
import { buildTour, figReducer, initialFigState, UNTITLED } from "./fig-machine";
import type { FigFile } from "./fig-machine";
import { FigOS } from "./fig-os";
import type { FigSpec, Phosphor } from "./fig-os";
import { defaultStickers, FigStickers } from "./fig-stickers";
import type { FigSticker } from "./fig-stickers";
import { useTilt } from "./use-tilt";

const IDLE_MS = 12_000;

const OTHER_FIELDS =
  "input, textarea, select, [contenteditable='true'], [role='menu'], [role='dialog']";

export interface FigComputerActions {
  draft: (file: FigFile) => void;
  ejectDisk: () => void;
  insertDisk: () => void;
}

const defaultFiles: FigFile[] = [
  {
    name: "Welcome.txt",
    text: "This disk remembers what you meant to say.\n\nType anything. The keys are real.",
  },
  {
    name: "Recipes.txt",
    text: "Fig and mint toast\n\n4 figs, torn\n6 mint leaves\n1 slice, well done\n\nEat over the sink.",
  },
  {
    name: "Ideas.txt",
    text: "1. Chair for thinking\n2. Lamp for afterwards\n3. Ask the computer",
  },
];

const defaultThoughts = [
  "A memo is a letter that gave up on hello.",
  "You saved that file twice. You must like it.",
  "If I had hands, I would tidy the desk.",
];

const defaultSpecs: FigSpec[] = [
  { label: "CPU", value: "Neural 8-bit" },
  { label: "Memory", value: "512K" },
  { label: "Free", value: "401K" },
  { label: "Drive", value: '5.25" A:' },
  { label: "Mood", value: "Attentive" },
];

export const defaultMemo =
  "Good morning. Your memo is drafted, your files are sorted, and your calendar is set. Ready when you are.";

const caseColors = (color: string) => ({
  "--case": color,
  "--case-dark": `color-mix(in oklab, ${color}, #4d4636 18%)`,
  "--case-deep": `color-mix(in oklab, ${color}, #4d4636 28%)`,
  "--case-edge": `color-mix(in oklab, ${color}, #4d4636 11%)`,
  "--case-light": `color-mix(in oklab, ${color}, #ffffff 48%)`,
  "--key": `color-mix(in oklab, ${color}, #fffdf2 45%)`,
});

const useIdle = () => {
  const [idle, setIdle] = useState(true);
  const timer = useRef(0);

  useEffect(
    () => () => {
      window.clearTimeout(timer.current);
    },
    [],
  );

  return {
    idle,
    wake: (canRest: () => boolean) => {
      setIdle(false);
      window.clearTimeout(timer.current);

      const rest = () => {
        if (canRest()) {
          setIdle(true);

          return;
        }

        timer.current = window.setTimeout(rest, IDLE_MS);
      };

      timer.current = window.setTimeout(rest, IDLE_MS);
    },
  };
};

interface OwnProps {
  actionsRef?: Ref<FigComputerActions>;
  autoPlay?: boolean;
  caseColor?: string;
  diskLabel?: string;
  files?: FigFile[];
  legends?: boolean;
  memo?: string;
  osName?: string;
  phosphor?: Phosphor;
  restAngle?: number;
  scanlines?: number;
  specs?: FigSpec[];
  stickers?: FigSticker[];
  thoughts?: string[];
  tilt?: number;
  typeDelay?: number;
}

export type FigComputerProps = Omit<ComponentProps<"div">, keyof OwnProps | "ref"> & OwnProps;

const Grill = () => (
  <div aria-hidden className="absolute right-25 bottom-25 grid h-20 w-32 grid-cols-4 gap-2">
    {["a", "b", "c", "d", "e", "f", "g", "h"].map((vent) => (
      <span
        key={vent}
        className="rounded-[--spacing(1)] bg-[#333] shadow-[inset_--spacing(1)_--spacing(1)_--spacing(1)_rgb(0_0_0/0.5)]"
      />
    ))}
  </div>
);

const FigMark = () => (
  <svg
    aria-hidden
    viewBox="0 0 24 32"
    className="absolute bottom-28 left-28 h-32 w-24 drop-shadow-[0_--spacing(0.5)_--spacing(0.5)_rgb(0_0_0/0.25)]"
  >
    <clipPath id="fig-mark">
      <path d="M12 6c1.4 4.2 9 7.6 9 15a9 9 0 0 1-18 0c0-7.4 7.6-10.8 9-15Z" />
    </clipPath>
    <g clipPath="url(#fig-mark)">
      <path fill="#7ec8a5" d="M0 4h24v9H0z" />
      <path fill="#f0d68a" d="M0 13h24v4.4H0z" />
      <path fill="#dd8378" d="M0 17.4h24v4.4H0z" />
      <path fill="#96568f" d="M0 21.8h24v4.4H0z" />
      <path fill="#4d3a70" d="M0 26.2h24V32H0z" />
    </g>
    <path fill="#4f9b78" d="M12.2 7C12 3.4 14.6 1 19 1.2 19 5 16.4 7.4 12.2 7Z" />
  </svg>
);

type MachineOptions = Pick<OwnProps, "actionsRef"> &
  Required<Pick<OwnProps, "autoPlay" | "files" | "memo" | "restAngle" | "tilt" | "typeDelay">>;

const useFigComputer = ({
  actionsRef,
  autoPlay,
  files,
  memo,
  restAngle,
  tilt,
  typeDelay,
}: MachineOptions) => {
  const still = useReducedMotion() ?? false;
  const [state, dispatch] = useReducer(figReducer, autoPlay ? memo : "", initialFigState);
  const { idle, wake } = useIdle();
  const { clear, pressed, set, tap } = useKeyPresses();
  const eject = useRef<HTMLElement>(null);
  const field = useRef<HTMLElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const touring = autoPlay && idle && !still;
  const { hold, rotateX, rotateY, touch } = useTilt({ restAngle, sway: touring, tilt });
  const { draft } = state;

  const memoField = () => (field.current instanceof HTMLTextAreaElement ? field.current : null);

  const claim = () => {
    dispatch({ type: "yield-tour" });
    wake(() => {
      const focused = document.activeElement;

      return !(
        root.current?.contains(focused) === true && focused?.matches(":focus-visible") === true
      );
    });
  };

  const draftMemo = (file: FigFile) => {
    claim();
    dispatch({ draft: { ...file, by: "user" }, type: "draft" });
  };

  const insertDisk = () => {
    claim();
    dispatch({ inserted: true, type: "disk" });

    if (document.activeElement?.closest("[data-slot=fig-floppy]")) {
      eject.current?.focus({ preventScroll: true });
    }
  };

  const ejectDisk = () => {
    claim();
    dispatch({ inserted: false, type: "disk" });
  };

  useImperativeHandle(actionsRef, () => ({ draft: draftMemo, ejectDisk, insertDisk }));

  const typeNext = useEffectEvent(() => {
    if (still) {
      dispatch({ type: "finish-draft" });

      return;
    }

    const id = keyIdFor(draft?.rest.charAt(0) ?? "");

    if (id !== null) {
      tap(id);
    }

    dispatch({ type: "advance" });
  });

  useEffect(() => {
    const pause = /^\s/u.test(draft?.rest ?? "") ? 1.7 : 1;
    const wait = still ? 0 : typeDelay * pause * (0.7 + Math.random() * 0.6);
    const timer = draft ? window.setTimeout(typeNext, wait) : 0;

    return () => {
      window.clearTimeout(timer);
    };
  }, [draft, still, typeDelay]);

  const stepTour = useEffectEvent((index: number) => {
    const tour = buildTour(memo, files);
    const step = tour[index];

    if (step) {
      dispatch({ step, total: tour.length, type: "tour" });
    }
  });

  const tourWait = buildTour(memo, files)[state.tour]?.wait ?? 0;
  const tourReady = touring && !draft;

  useEffect(() => {
    const timer = tourReady ? window.setTimeout(stepTour, tourWait, state.tour) : 0;

    return () => {
      window.clearTimeout(timer);
    };
  }, [state.tour, tourReady, tourWait]);

  const wasTouring = useRef(touring);
  useEffect(() => {
    if (touring && !wasTouring.current) {
      dispatch({ type: "resume-tour" });
    }

    wasTouring.current = touring;
  }, [touring]);

  const focusMemo = () => {
    if (state.disposable) {
      flushSync(() => {
        dispatch({ type: "new-memo" });
      });
    } else if (state.windows.at(-1)?.app !== "memo") {
      flushSync(() => {
        dispatch({ app: "memo", type: "open" });
      });
    }

    const input = memoField();

    if (input && document.activeElement !== input) {
      input.focus({ preventScroll: true });
      input.setSelectionRange(input.value.length, input.value.length);
    }

    return input;
  };

  const replaceSelection = (text: string, remove: number) => {
    const input = focusMemo();

    if (!input) {
      return;
    }

    const { selectionEnd, selectionStart, value } = input;

    const start =
      selectionStart === selectionEnd ? Math.max(0, selectionStart - remove) : selectionStart;

    flushSync(() => {
      dispatch({ text: value.slice(0, start) + text + value.slice(selectionEnd), type: "edit" });
    });
    input.setSelectionRange(start + text.length, start + text.length);
  };

  const moveCaret = (step: number) => {
    const input = focusMemo();
    const position = Math.max(0, (input?.selectionStart ?? 0) + step);
    input?.setSelectionRange(position, position);
  };

  const [shift, setShift] = useState(false);

  const typeKey = (id: string) => {
    claim();

    switch (id) {
      case "ArrowLeft": {
        moveCaret(-1);
        break;
      }

      case "ArrowRight": {
        moveCaret(1);
        break;
      }

      case "Backspace": {
        replaceSelection("", 1);
        break;
      }

      case "Draft": {
        draftMemo({ name: UNTITLED, text: memo });
        break;
      }

      case "Enter": {
        replaceSelection("\n", 0);
        break;
      }

      case "Escape": {
        const app = state.windows.at(-1)?.app;

        if (app) {
          dispatch({ app, type: "close" });
        }

        break;
      }

      case "Shift": {
        setShift(!shift);
        break;
      }

      default: {
        replaceSelection(shift ? id.toUpperCase() : id, 0);
        setShift(false);
      }
    }
  };

  const onPageKey = useEffectEvent((event: KeyboardEvent) => {
    const { target } = event;

    if (event.metaKey || event.ctrlKey || event.altKey || !(target instanceof Element)) {
      return;
    }

    const inMemo = target === field.current;

    if (!inMemo && target.closest(OTHER_FIELDS)) {
      return;
    }

    const onControl = target.closest("a, button") !== null;
    const id = keyIdFor(event.key);

    if (id !== null && !(onControl && event.key.length > 1)) {
      set(id, true);
    }

    const types = event.key.length === 1 && !(onControl && event.key === " ");

    if (inMemo) {
      claim();
    } else if (types || (event.key === "Backspace" && !onControl)) {
      claim();
      focusMemo();
    }
  });

  const onPageKeyUp = useEffectEvent((event: KeyboardEvent) => {
    const id = keyIdFor(event.key);

    if (id !== null) {
      set(id, false);
    }
  });

  const releaseKeys = useEffectEvent(clear);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    document.addEventListener(
      "keydown",
      (event) => {
        onPageKey(event);
      },
      { signal },
    );
    document.addEventListener(
      "keyup",
      (event) => {
        onPageKeyUp(event);
      },
      { signal },
    );
    window.addEventListener(
      "blur",
      () => {
        releaseKeys();
      },
      { signal },
    );

    return () => {
      controller.abort();
    };
  }, []);

  const keys = shift ? new Set([...pressed, "Shift"]) : pressed;

  return {
    claim,
    dispatch,
    draftMemo,
    eject,
    ejectDisk,
    field,
    hold,
    insertDisk,
    keys,
    root,
    rotateX,
    rotateY,
    setKey: set,
    state,
    touch,
    typeKey,
  };
};

export const FigComputer = ({
  actionsRef,
  autoPlay = true,
  caseColor = "#E0DCCF",
  className,
  diskLabel = "MEMOS",
  files = defaultFiles,
  legends = true,
  memo = defaultMemo,
  osName = "FigOS 1.0",
  phosphor = "white",
  restAngle = -15,
  scanlines = 1,
  specs = defaultSpecs,
  stickers = defaultStickers,
  style,
  thoughts = defaultThoughts,
  tilt = 10,
  typeDelay = 70,
  ...props
}: FigComputerProps) => {
  const front = useRef<HTMLDivElement>(null);

  const machine = useFigComputer({
    actionsRef,
    autoPlay,
    files,
    memo,
    restAngle,
    tilt,
    typeDelay,
  });

  const { claim, dispatch, ejectDisk, hold, insertDisk, setKey, state, typeKey } = machine;

  return (
    <div
      data-slot="fig-computer"
      className={cn("@container w-full touch-pan-y select-none", className)}
      style={{ ...caseColors(caseColor), ...style }}
      {...props}
      ref={machine.root}
      onFocusCapture={claim}
      onKeyDownCapture={claim}
      onPointerDownCapture={claim}
      {...machine.touch}
    >
      <div className="relative isolate mx-auto h-560 w-600 perspective-[--spacing(2000)] [--spacing:min(calc(100cqw/600),calc(100svh/700))]">
        <motion.div
          style={{ rotateX: machine.rotateX, rotateY: machine.rotateY }}
          className="absolute top-34 left-104 h-440 w-360 transform-3d"
        >
          <div
            aria-hidden
            className="absolute -bottom-170 -left-90 h-340 w-600 rotate-x-90 bg-[radial-gradient(closest-side,rgb(60_50_30/0.42),rgb(60_50_30/0.12)_62%,transparent)]"
          />
          <div
            aria-hidden
            className="absolute -bottom-150 -left-30 h-220 w-420 transform-[translateZ(--spacing(236))_rotateX(90deg)] bg-[radial-gradient(closest-side,rgb(60_50_30/0.4),transparent)]"
          />
          <div
            aria-hidden
            className="absolute top-0 left-0 h-440 w-200 transform-[rotateY(-90deg)_translateZ(--spacing(100))] bg-(--case) shadow-[inset_--spacing(10)_0_--spacing(20)_rgb(0_0_0/0.05)]"
          />
          <div
            aria-hidden
            className="absolute top-0 left-0 h-440 w-200 transform-[rotateY(90deg)_translateZ(--spacing(260))] bg-linear-to-r from-(--case-dark) to-[color-mix(in_oklab,var(--case-dark),#4d4636_10%)]"
          />
          <div
            aria-hidden
            className="absolute top-0 left-0 h-200 w-360 transform-[rotateX(90deg)_translateZ(--spacing(100))] bg-(--case-light)"
          />
          <div
            ref={front}
            data-slot="fig-computer-front"
            className="absolute inset-0 translate-z-100 bg-linear-135 from-(--case-light) to-(--case) shadow-[inset_--spacing(2)_--spacing(2)_--spacing(5)_rgb(255_255_255/0.8),inset_--spacing(-5)_--spacing(-5)_--spacing(15)_rgb(0_0_0/0.1)]"
          >
            <div className="absolute top-40 left-40 h-220 w-280 rounded-[--spacing(16)] bg-[color-mix(in_oklab,var(--case),#8b8a90_16%)] p-10 shadow-[inset_--spacing(2)_--spacing(2)_--spacing(8)_rgb(0_0_0/0.2),inset_--spacing(-2)_--spacing(-2)_--spacing(8)_rgb(255_255_255/0.5)]">
              <div className="relative size-full">
                <FigOS
                  dispatch={dispatch}
                  files={files}
                  memoRef={machine.field}
                  name={osName}
                  phosphor={phosphor}
                  scanlines={scanlines}
                  specs={specs}
                  state={state}
                  thoughts={thoughts}
                  onGrabChange={hold}
                  onDraft={() => {
                    machine.draftMemo({ name: UNTITLED, text: memo });
                  }}
                />
              </div>
            </div>
            <div className="absolute top-290 left-160 h-12 w-140 rounded-[--spacing(6)] bg-[#2b2b2b] shadow-[inset_--spacing(2)_--spacing(2)_--spacing(5)_rgb(0_0_0/0.6),0_--spacing(1)_0_rgb(255_255_255/0.6)]">
              <span
                data-inserted={state.disk || undefined}
                className="absolute inset-x-7 top-4.5 h-3 rounded-[--spacing(1)] bg-linear-to-b from-[#6a6a72] to-[#3a3a40] opacity-0 transition-opacity delay-700 duration-150 data-inserted:opacity-100 not-data-inserted:delay-0"
              />
            </div>
            <span
              aria-hidden
              data-on={state.disk || undefined}
              className="absolute top-293 left-308 size-6 rounded-full bg-[#7a7466] shadow-[inset_0_--spacing(1)_--spacing(1)_rgb(0_0_0/0.3)] transition-colors delay-700 duration-200 data-on:bg-[#E57D25] data-on:shadow-[0_0_--spacing(6)_#E57D25]"
            />
            <Button
              aria-label="Eject disk"
              ref={machine.eject}
              disabled={!state.disk}
              focusableWhenDisabled
              onClick={ejectDisk}
              className="group/eject absolute top-288 left-319 size-16 cursor-pointer rounded-[--spacing(3)] bg-(--case-dark) p-0 outline-0 before:absolute before:-inset-6 focus-visible:outline-[length:--spacing(2)] focus-visible:outline-offset-[--spacing(2)] focus-visible:outline-[#2B6CB0] data-disabled:cursor-default"
            >
              <span className="absolute inset-0 -translate-y-2 rounded-[--spacing(3)] bg-(--key) shadow-[inset_0_--spacing(1)_0_rgb(255_255_255/0.7)] transition-transform duration-100 group-active/eject:translate-y-0 group-data-disabled/eject:translate-y-0" />
            </Button>
            <FigMark />
            <Grill />
            <FigStickers plane={front} stickers={stickers} onGrabChange={hold} />
          </div>
          <FigKeyboard
            legends={legends}
            pressed={machine.keys}
            onKey={typeKey}
            onKeyDown={setKey}
          />
        </motion.div>
        <FigFloppy
          inserted={state.disk}
          label={diskLabel}
          plane={front}
          pitch={machine.rotateX}
          turn={machine.rotateY}
          onGrabChange={hold}
          onInsert={insertDisk}
        />
      </div>
    </div>
  );
};
