"use client";

import { useEffect } from "react";
import { noop } from "@tanstack/react-query";
import { ArrowUp, Check, X } from "lucide-react";
import { AnimatePresence, animate, motion, useMotionValue, useTransform } from "motion/react";
import { arrowHead } from "@repo/inspector/annotations";
import { CaptureBar } from "@repo/inspector/capture-bar";
import { inspectorCss } from "@repo/inspector/styles";

import { DemoCursor, DemoStage } from "./demo-stage.tsx";
import { useTimeline } from "./demo-timeline.ts";
import { Typed } from "./demo-typed.tsx";
import {
  AddressBar,
  EASE_OUT,
  PRESS_MS,
  STAGE_HEIGHT,
  STAGE_WIDTH,
  Window,
  move,
  press,
  restPointer,
  useFollow,
} from "./scene-parts.tsx";
import {
  ARROW_FROM,
  ARROW_TO,
  CARD,
  NOTE,
  NOTE_TEXT,
  PlayerCard,
  SHOT,
  Shot,
  placed,
} from "./scene-player.tsx";

import type { BarTool } from "@repo/inspector/capture-bar";
import type { ReactNode } from "react";
import type { Beat } from "./demo-timeline.ts";
import type { Box } from "./scene-player.tsx";
import type { Pointer, SceneProps } from "./scene-parts.tsx";

interface SaveState extends Pointer {
  arrow: "done" | "drawing" | "none";
  bar: boolean;
  capturing: boolean;
  dialog: boolean;
  hover: "card" | "headline" | "none";
  keys: boolean;
  name: boolean;
  note: "done" | "empty" | "none" | "typing";
  picked: boolean;
  scrolled: boolean;
  tags: boolean;
  toast: boolean;
  tool: BarTool;
}

const LENGTH = 19_700;
const HEADLINE = { height: 88, width: 250, x: 48, y: 70 } satisfies Box;
const SHOT_SCALE = 0.69;
const HANDLES = ["nw", "n", "ne", "e", "se", "s", "sw", "w"];
const DIALOG_HEIGHT = 386;

const initial: SaveState = {
  ...restPointer,
  arrow: "none",
  bar: false,
  capturing: false,
  dialog: false,
  hover: "none",
  keys: false,
  name: false,
  note: "none",
  picked: false,
  scrolled: false,
  tags: false,
  toast: false,
  tool: "inspect",
};

const beats: Beat<SaveState>[] = [
  { at: 500, set: { keys: true } },
  { at: 1100, set: { bar: true, keys: false } },
  move(1500, "headline", 700),
  { at: 2000, set: { hover: "headline" } },
  move(2700, "card", 700),
  { at: 3150, set: { hover: "card" } },
  ...press(3800),
  { at: 3800 + PRESS_MS, set: { picked: true } },
  { at: 4400, set: { cursor: '[aria-label^="Annotate"]', cursorMs: 500 } },
  ...press(4900),
  { at: 4900 + PRESS_MS, set: { tool: "select" } },
  { at: 5300, set: { cursor: '[aria-label^="Arrow"]', cursorMs: 350 } },
  ...press(5700),
  { at: 5700 + PRESS_MS, set: { tool: "arrow" } },
  move(6100, "arrow-from", 500),
  { at: 6700, set: { pressed: true } },
  { at: 6800, set: { arrow: "drawing" } },
  move(6800, "arrow-to", 700),
  { at: 7550, set: { arrow: "done", pressed: false } },
  { at: 7900, set: { cursor: '[aria-label^="Text"]', cursorMs: 500 } },
  ...press(8450),
  { at: 8450 + PRESS_MS, set: { tool: "text" } },
  move(8900, "note", 500),
  ...press(9450),
  { at: 9450 + PRESS_MS, set: { note: "empty" } },
  { at: 9900, set: { note: "typing" } },
  { at: 11_000, set: { cursor: '[aria-label^="Save"]', cursorMs: 600 } },
  ...press(11_650),
  { at: 11_650 + PRESS_MS, set: { capturing: true, note: "done" } },
  { at: 11_950, set: { capturing: false, dialog: true } },
  { at: 12_400, set: { name: true } },
  { at: 13_700, set: { scrolled: true } },
  { at: 14_300, set: { tags: true } },
  move(14_700, "save", 600),
  ...press(15_600),
  {
    at: 15_600 + PRESS_MS,
    set: {
      arrow: "none",
      bar: false,
      dialog: false,
      hover: "none",
      name: false,
      note: "none",
      picked: false,
      scrolled: false,
      tags: false,
      toast: true,
      tool: "inspect",
    },
  },
  move(15_800, "rest", 1000),
  { at: 19_000, set: { toast: false } },
];

const Line = ({ className, width }: { className?: string; width: number }) => (
  <span className={`block h-2 rounded-full bg-zinc-200 ${className ?? ""}`} style={{ width }} />
);

const Page = () => (
  <div className="absolute inset-0 bg-white">
    <div className="absolute top-5 right-12 left-12 flex items-center gap-3">
      <span className="size-5 rounded-md bg-zinc-900" />
      <Line width={56} />
      <span className="flex-1" />
      <Line width={40} />
      <Line width={48} />
      <Line width={36} />
      <span className="h-7 w-16 rounded-full bg-zinc-100" />
    </div>
    <div className="absolute flex flex-col gap-3" data-target="headline" style={placed(HEADLINE)}>
      <span className="text-[30px] leading-10 font-semibold tracking-tight text-zinc-900">
        Listen together.
      </span>
      <Line width={220} />
      <Line width={156} />
    </div>
    <PlayerCard />
    {[48, 262, 476].map((left) => (
      <div
        key={left}
        className="absolute top-[268px] flex h-40 w-[196px] flex-col gap-2.5 rounded-2xl bg-zinc-50 p-3"
        style={{ left }}
      >
        <span className="h-20 rounded-lg bg-zinc-200/70" />
        <Line width={104} />
        <Line className="bg-zinc-200/70" width={68} />
      </div>
    ))}
  </div>
);

const Arrow = ({ instant, state }: { instant: boolean; state: SaveState["arrow"] }) => {
  const progress = useMotionValue(state === "none" ? 0 : 1);

  useEffect(() => {
    if (state !== "drawing" || instant) {
      progress.set(state === "none" ? 0 : 1);

      return () => {
        progress.stop();
      };
    }

    progress.set(0);

    const controls = animate(progress, 1, { duration: 0.7, ease: [0.45, 0, 0.2, 1] });

    return () => {
      controls.stop();
    };
  }, [instant, progress, state]);

  const tip = useTransform(progress, (value) => ({
    x: ARROW_FROM.x + (ARROW_TO.x - ARROW_FROM.x) * value,
    y: ARROW_FROM.y + (ARROW_TO.y - ARROW_FROM.y) * value,
  }));

  const x2 = useTransform(tip, (point) => point.x);
  const y2 = useTransform(tip, (point) => point.y);

  const head = useTransform(tip, (point) =>
    arrowHead(ARROW_FROM, point, 14)
      .map((corner) => `${corner.x},${corner.y}`)
      .join(" "),
  );

  const headOpacity = useTransform(progress, [0, 0.2], [0, 1]);

  return state === "none" ? null : (
    <svg className="absolute inset-0 size-full overflow-visible">
      <motion.line className="uic-stroke" x1={ARROW_FROM.x} x2={x2} y1={ARROW_FROM.y} y2={y2} />
      <motion.polygon className="uic-head" points={head} style={{ opacity: headOpacity }} />
    </svg>
  );
};

const fieldClassName =
  "flex min-h-10 items-center rounded-[10px] border border-transparent bg-(--uic-bg-2) px-3 py-[9px] text-sm leading-5";

const Field = ({
  children,
  className,
  focused = false,
  multiline = false,
  placeholder,
}: {
  children?: ReactNode;
  className?: string;
  focused?: boolean;
  multiline?: boolean;
  placeholder: string;
}) => (
  <span
    className={`${fieldClassName} ${className ?? ""}`}
    style={
      focused
        ? { borderColor: "var(--uic-focus)", boxShadow: "0 0 0 3px var(--uic-focus-soft)" }
        : undefined
    }
  >
    {children ?? (
      <span className={`text-(--uic-fg-2) ${multiline ? "" : "truncate"}`}>{placeholder}</span>
    )}
  </span>
);

const SaveDialog = ({ instant, scene }: { instant: boolean; scene: SaveState }) => {
  const { offset, setContent, setViewport } = useFollow();

  return (
    <>
      <motion.div
        animate={{ opacity: 1 }}
        className="absolute inset-0 bg-(--uic-scrim)"
        exit={{ opacity: 0 }}
        initial={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
      />
      <motion.div
        ref={setViewport}
        animate={{ filter: "blur(0px)", opacity: 1, scale: 1 }}
        className="absolute top-1/2 left-1/2 w-[440px] -translate-1/2 overflow-hidden rounded-2xl bg-(--uic-bg) text-(--uic-fg) shadow-(--uic-shadow)"
        exit={{ filter: "blur(2px)", opacity: 0, scale: 0.96 }}
        initial={{ filter: "blur(2px)", opacity: 0, scale: 0.96 }}
        style={{ height: DIALOG_HEIGHT }}
        transition={{ duration: 0.25, ease: EASE_OUT }}
      >
        <motion.div
          ref={setContent}
          animate={{ y: scene.scrolled ? offset : 0 }}
          className="flex flex-col gap-3 p-4"
          initial={false}
          transition={{ duration: 0.55, ease: [0.32, 0.72, 0, 1] }}
        >
          <div className="flex items-center justify-between gap-3">
            <span className="text-[15px] font-semibold tracking-[-0.01em]">Save a component</span>
            <span className="grid size-7 place-items-center text-(--uic-fg-2)">
              <X size={16} strokeWidth={1.8} />
            </span>
          </div>
          <div className="relative flex h-[200px] items-center justify-center overflow-hidden rounded-xl bg-(--uic-bg-2) p-3">
            <Shot className="rounded" scale={SHOT_SCALE} />
            <span className="absolute bottom-2 left-2 rounded-md bg-black/65 px-2 py-0.5 font-[ui-monospace,SFMono-Regular,monospace] text-[11px] leading-4 font-medium text-white tabular-nums">
              {SHOT.width} × {SHOT.height}
            </span>
          </div>
          <span className="-mt-1 truncate text-xs text-(--uic-fg-2)">
            div.player on radio.example
          </span>
          <Field focused={!scene.scrolled} placeholder="Name it, like “Shutter button”">
            {scene.name ? (
              <Typed duration={1000} instant={instant} on={scene.name} text="Springy mini player" />
            ) : undefined}
          </Field>
          <Field
            className="min-h-[84px] items-start"
            multiline
            placeholder="Notes for your agent (optional): what moves, what it responds to."
          />
          <div className="grid grid-cols-2 gap-2">
            <Field placeholder="Made by (optional)" />
            <Field placeholder="Their link (optional)" />
          </div>
          <Field focused={scene.scrolled} placeholder="Tags, comma separated: hover, onboarding">
            {scene.tags ? (
              <Typed duration={700} instant={instant} on={scene.tags} text="player, spring" />
            ) : undefined}
          </Field>
          <div className="flex items-center justify-between gap-3 border-t border-(--uic-border) pt-3">
            <span className="flex min-w-0 items-center gap-2 text-xs text-(--uic-fg-2)">
              <span className="truncate">Saves to your references</span>
              <kbd className="flex-none rounded-[5px] border border-(--uic-border) px-[5px] font-[inherit] text-[11px]">
                ⌘ ↵
              </kbd>
            </span>
            <span className="flex flex-none gap-1.5">
              <span className="flex h-8 items-center rounded-full bg-(--uic-bg-2) px-3.5 text-[13px] font-medium">
                Back
              </span>
              <span
                className="flex h-8 items-center rounded-full bg-(--uic-accent) px-3.5 text-[13px] font-medium text-(--uic-accent-fg)"
                data-target="save"
              >
                Save
              </span>
            </span>
          </div>
        </motion.div>
      </motion.div>
    </>
  );
};

const Toast = () => (
  <motion.div
    animate={{ opacity: 1, scale: 1, y: 0 }}
    className="absolute right-6 bottom-6 flex max-w-[360px] items-center gap-3 rounded-[14px] bg-(--uic-bg) py-3 pr-3 pl-3.5 text-(--uic-fg) shadow-(--uic-shadow)"
    exit={{ opacity: 0, scale: 0.98, transition: { duration: 0.2, ease: "easeIn" }, y: 6 }}
    initial={{ opacity: 0, scale: 0.97, y: 12 }}
    transition={{ duration: 0.3, ease: EASE_OUT }}
  >
    <span className="grid size-[22px] flex-none place-items-center rounded-full bg-(--uic-accent) text-(--uic-accent-fg)">
      <Check className="size-3.5" strokeWidth={2.4} />
    </span>
    <span className="flex min-w-0 flex-1 flex-col">
      <span className="font-medium">Saved to your references</span>
      <span className="text-xs leading-4 text-(--uic-fg-2)">
        Build it from your references, or ask your agent: “build my latest UICapsule reference”.
      </span>
    </span>
    <span className="grid size-7 flex-none place-items-center text-(--uic-fg-2)">
      <X size={16} strokeWidth={1.8} />
    </span>
  </motion.div>
);

const Keys = () => (
  <motion.div
    animate={{ opacity: 1, y: 0 }}
    className="absolute bottom-6 left-1/2 flex -translate-x-1/2 gap-1 rounded-xl bg-zinc-900/90 p-1.5"
    exit={{ opacity: 0, scale: 0.96 }}
    initial={{ opacity: 0, y: 6 }}
    transition={{ duration: 0.2, ease: EASE_OUT }}
  >
    {["⌥", "⇧", "R"].map((key) => (
      <kbd
        key={key}
        className="grid h-7 min-w-7 place-items-center rounded-md bg-white/15 px-1.5 font-sans text-sm text-white"
      >
        {key}
      </kbd>
    ))}
  </motion.div>
);

const Note = ({ instant, state }: { instant: boolean; state: SaveState["note"] }) => {
  if (state === "none") {
    return null;
  }

  const at = { left: NOTE.x, minHeight: 24, top: NOTE.y };

  if (state === "empty") {
    return (
      <span className="uic-note-input" style={{ ...at, color: "rgb(255 255 255 / 0.7)" }}>
        Add a note
      </span>
    );
  }

  return (
    <span className={state === "typing" ? "uic-note-input" : "uic-note"} style={at}>
      <Typed duration={900} instant={instant} on text={NOTE_TEXT} />
    </span>
  );
};

const Overlay = ({ instant, scene }: { instant: boolean; scene: SaveState }) => {
  const capturing = scene.tool === "inspect";
  const hovered = scene.hover === "card" ? CARD : HEADLINE;

  return (
    <div
      className="uic-inspector"
      data-capturing={scene.capturing ? "" : undefined}
      style={{ position: "absolute", zIndex: 1 }}
    >
      {scene.bar ? (
        <div
          className="uic-surface uic-chrome"
          data-active={capturing ? "" : undefined}
          data-dim={capturing && !scene.picked ? "" : undefined}
          data-hovering={scene.hover === "none" ? undefined : ""}
        >
          {capturing && !scene.picked ? (
            <div className="uic-hint">
              Click an element or drag an area. <kbd>Esc</kbd> to close.
            </div>
          ) : null}
          {scene.hover === "none" || scene.picked ? null : (
            <div className="uic-highlight" style={placed(hovered)}>
              <span className="uic-label">{scene.hover === "card" ? "div.player" : "h1"}</span>
            </div>
          )}
          {scene.picked ? (
            <div className="uic-box" style={placed(CARD)}>
              <span className="uic-label">
                {CARD.width} × {CARD.height}
              </span>
              {capturing
                ? HANDLES.map((handle) => (
                    <span key={handle} className="uic-handle" data-handle={handle} />
                  ))
                : null}
            </div>
          ) : null}
        </div>
      ) : null}
      <div className="uic-marks">
        <Arrow instant={instant} state={scene.arrow} />
        <Note instant={instant} state={scene.note} />
      </div>
      {scene.bar && !scene.dialog ? (
        <CaptureBar
          action={{ icon: <ArrowUp />, label: "Save", onPress: noop }}
          tool={scene.tool}
          visible={false}
          onGroup={noop}
          onInspect={noop}
          onPage={noop}
          onTool={noop}
          onVisible={noop}
        />
      ) : null}
      <AnimatePresence>
        {scene.keys ? <Keys key="keys" /> : null}
        {scene.dialog ? <SaveDialog key="dialog" instant={instant} scene={scene} /> : null}
        {scene.toast ? <Toast key="toast" /> : null}
      </AnimatePresence>
    </div>
  );
};

const Mark = ({ name, x, y }: { name: string; x: number; y: number }) => (
  <span className="absolute size-0" data-target={name} style={{ left: x, top: y }} />
);

const SaveScene = ({ onLoop, playing }: SceneProps) => {
  const scene = useTimeline({ beats, initial, length: LENGTH, onLoop, playing, poster: 10_900 });

  return (
    <DemoStage
      height={STAGE_HEIGHT}
      label="A web page with a music player card. The UICapsule bar opens at the bottom, the card is selected, an arrow and a note mark its scrubber, and the save dialog opens with the screenshot. It is named and tagged, saved, and a toast confirms it is in your references."
      width={STAGE_WIDTH}
    >
      <style>{inspectorCss}</style>
      <Window bar={<AddressBar url="radio.example/listen" />}>
        <Page />
        <Mark name="arrow-from" x={ARROW_FROM.x} y={ARROW_FROM.y} />
        <Mark name="arrow-to" x={ARROW_TO.x} y={ARROW_TO.y} />
        <Mark name="note" x={NOTE.x + 4} y={NOTE.y + 10} />
        <Mark name="rest" x={300} y={214} />
        <Overlay instant={!playing} scene={scene} />
      </Window>
      <DemoCursor duration={scene.cursorMs} pressed={scene.pressed} target={scene.cursor} />
    </DemoStage>
  );
};

/** The extension at work on a page: snap to an element, mark it up, save it as a reference. */
export const saveDemo = { Scene: SaveScene, length: LENGTH };
