"use client";

import { memo, useEffect, useRef, useState } from "react";
import { Toolbar } from "@base-ui/react/toolbar";
import { cn } from "cn";

interface KeyCap {
  id: string;
  label: string;
  legend?: string;
  span?: 2 | 6;
}

const SPANS = { 2: "col-span-2", 6: "col-span-6" };

const TAP_MS = 110;

const letters = (row: string) =>
  Array.from(row, (character) => ({ id: character, label: character.toUpperCase() }));

const KEYS: KeyCap[] = [
  ...letters("qwertyuiop"),
  { id: "Backspace", label: "Delete", legend: "del", span: 2 },
  ...letters("asdfghjkl"),
  { id: "'", label: "Apostrophe", legend: "'" },
  { id: "Enter", label: "Return", legend: "return", span: 2 },
  { id: "Shift", label: "Shift", legend: "shift", span: 2 },
  ...letters("zxcvbnm"),
  { id: ",", label: "Comma", legend: "," },
  { id: ".", label: "Period", legend: "." },
  { id: "?", label: "Question mark", legend: "?" },
  { id: "Escape", label: "Escape", legend: "esc" },
  { id: "Draft", label: "Draft a memo", legend: "draft", span: 2 },
  { id: " ", label: "Space", legend: "", span: 6 },
  { id: "ArrowLeft", label: "Left", legend: "←" },
  { id: "ArrowRight", label: "Right", legend: "→" },
  { id: "!", label: "Exclamation mark", legend: "!" },
];

const KNOWN = new Set(KEYS.map((key) => key.id));

const ALIASES = new Map([
  ["\n", "Enter"],
  ['"', "'"],
  [":", ","],
  [";", ","],
]);

export const keyIdFor = (key: string) => {
  const id = ALIASES.get(key) ?? (key.length === 1 ? key.toLowerCase() : key);

  if (KNOWN.has(id)) {
    return id;
  }

  if (key.length !== 1) {
    return null;
  }

  return /\d/u.test(key) ? "qwertyuiop".charAt((Number(key) + 9) % 10) : "?";
};

const withKey = (keys: ReadonlySet<string>, id: string, down: boolean) => {
  if (keys.has(id) === down) {
    return keys;
  }

  const next = new Set(keys);

  if (down) {
    next.add(id);
  } else {
    next.delete(id);
  }

  return next;
};

export const useKeyPresses = () => {
  const [pressed, setPressed] = useState<ReadonlySet<string>>(new Set());
  const timers = useRef(new Map<string, number>());

  useEffect(() => {
    const pending = timers.current;

    return () => {
      for (const timer of pending.values()) {
        window.clearTimeout(timer);
      }
    };
  }, []);

  const set = (id: string, down: boolean) => {
    window.clearTimeout(timers.current.get(id));
    setPressed((keys) => withKey(keys, id, down));
  };

  return {
    clear: () => {
      setPressed(new Set());
    },
    pressed,
    set,
    tap: (id: string) => {
      set(id, true);
      timers.current.set(
        id,
        window.setTimeout(() => {
          setPressed((keys) => withKey(keys, id, false));
        }, TAP_MS),
      );
    },
  };
};

interface KeyProps {
  cap: KeyCap;
  legends: boolean;
  onKey: (id: string) => void;
  onKeyDown: (id: string, down: boolean) => void;
  pressed: boolean;
}

const Key = memo(
  ({ cap, legends, onKey, onKeyDown, pressed }: KeyProps) => (
    <Toolbar.Button
      aria-label={cap.label}
      data-pressed={pressed || undefined}
      data-slot="fig-key"
      onClick={() => {
        onKey(cap.id);
      }}
      onMouseDown={(event) => {
        event.preventDefault();
      }}
      onPointerCancel={() => {
        onKeyDown(cap.id, false);
      }}
      onPointerDown={() => {
        onKeyDown(cap.id, true);
      }}
      onPointerLeave={() => {
        onKeyDown(cap.id, false);
      }}
      onPointerUp={() => {
        onKeyDown(cap.id, false);
      }}
      className={cn(
        "group/key relative h-22 cursor-pointer touch-manipulation outline-0 select-none",
        cap.span && SPANS[cap.span],
      )}
    >
      <span className="absolute inset-0 translate-y-6 rounded-[--spacing(4)] bg-(--case-dark) shadow-[0_--spacing(2)_--spacing(7)_rgb(0_0_0/0.22)]" />
      <span className="absolute inset-0 flex items-center justify-center rounded-[--spacing(4)] bg-(--key) font-sans text-[length:--spacing(8)] font-medium text-black/45 shadow-[inset_0_--spacing(1)_0_rgb(255_255_255/0.6)] transition-transform duration-75 ease-out group-hover/key:brightness-103 group-focus-visible/key:outline-[length:--spacing(2)] group-focus-visible/key:outline-[#2B6CB0] group-data-pressed/key:translate-y-4.5 group-data-pressed/key:brightness-94">
        {legends ? (cap.legend ?? cap.label) : null}
      </span>
    </Toolbar.Button>
  ),
  (before, after) => before.pressed === after.pressed && before.legends === after.legends,
);

Key.displayName = "Key";

interface FigKeyboardProps {
  legends: boolean;
  onKey: (id: string) => void;
  onKeyDown: (id: string, down: boolean) => void;
  pressed: ReadonlySet<string>;
}

export const FigKeyboard = ({ legends, onKey, onKeyDown, pressed }: FigKeyboardProps) => (
  <div
    data-slot="fig-keyboard"
    className="absolute -bottom-118 left-0 h-140 w-360 origin-top transform-[translateZ(--spacing(164))_rotateX(66deg)] transform-3d"
  >
    <Toolbar.Root
      aria-label="Fig Mint keyboard"
      className="absolute inset-0 grid translate-z-9 grid-cols-12 content-start gap-x-6 gap-y-9 overflow-hidden bg-(--case) px-14 pt-10 shadow-[inset_--spacing(1)_--spacing(1)_--spacing(2)_rgb(255_255_255/0.5),inset_--spacing(-5)_--spacing(-5)_--spacing(15)_rgb(0_0_0/0.1)]"
    >
      {KEYS.map((cap) => (
        <Key
          key={cap.id}
          cap={cap}
          legends={legends}
          pressed={pressed.has(cap.id)}
          onKey={onKey}
          onKeyDown={onKeyDown}
        />
      ))}
    </Toolbar.Root>
    <div className="absolute bottom-0 left-0 h-18 w-full origin-bottom transform-[translateZ(--spacing(9))_rotateX(90deg)] bg-linear-to-b from-(--case-edge) to-(--case-deep)" />
    <div className="absolute top-0 left-0 h-full w-18 origin-left transform-[translateZ(--spacing(9))_rotateY(90deg)] bg-linear-to-b from-(--case-edge) to-(--case-deep)" />
    <div className="absolute top-0 right-0 h-full w-18 origin-right transform-[translateZ(--spacing(9))_rotateY(-90deg)] bg-linear-to-b from-(--case-edge) to-(--case-deep)" />
  </div>
);
