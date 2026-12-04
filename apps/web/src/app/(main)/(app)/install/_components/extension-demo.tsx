"use client";

import { useEffect } from "react";
import { noop } from "@tanstack/react-query";
import { ArrowUp, Check, Heart, Lock, Play, X } from "lucide-react";
import { AnimatePresence, animate, motion, useMotionValue, useTransform } from "motion/react";
import { arrowHead } from "@repo/inspector/annotations";
import { CaptureBar } from "@repo/inspector/capture-bar";
import { inspectorCss } from "@repo/inspector/styles";

import { DemoCursor, DemoStage, useStagePlayback } from "./demo-stage.tsx";
import { useTimeline } from "./demo-timeline.ts";
import { Typed } from "./demo-typed.tsx";

import type { BarTool } from "@repo/inspector/capture-bar";
import type { CSSProperties } from "react";
import type { Beat } from "./demo-timeline.ts";

interface Box {
  height: number;
  width: number;
  x: number;
  y: number;
}

interface ExtensionScene {
  arrow: "done" | "drawing" | "none";
  bar: boolean;
  capturing: boolean;
  cursor: string;
  cursorMs: number;
  dialog: boolean;
  hover: "card" | "headline" | "none";
  keys: boolean;
  name: boolean;
  note: boolean;
  picked: boolean;
  pressed: boolean;
  toast: boolean;
  tool: BarTool;
}

const WIDTH = 640;
const HEIGHT = 400;
const EASE_OUT = [0.22, 1, 0.36, 1] as const;

const HEADLINE = { height: 84, width: 236, x: 40, y: 64 } satisfies Box;
const CARD = { height: 148, width: 280, x: 318, y: 56 } satisfies Box;
const ARROW_FROM = { x: 356, y: 234 };
const ARROW_TO = { x: 420, y: 166 };
const NOTE = { x: 210, y: 222 };
const NOTE_TEXT = "Springs past the ends";
const SHOT = { height: 196, width: 392, x: 206, y: 50 } satisfies Box;
const SHOT_SCALE = 0.48;
const HANDLES = ["nw", "n", "ne", "e", "se", "s", "sw", "w"];

const placed = (box: Box) =>
  ({ height: box.height, left: box.x, top: box.y, width: box.width }) satisfies CSSProperties;

const target = (name: string) => `[data-target="${name}"]`;

const initial: ExtensionScene = {
  arrow: "none",
  bar: false,
  capturing: false,
  cursor: target("rest"),
  cursorMs: 0,
  dialog: false,
  hover: "none",
  keys: false,
  name: false,
  note: false,
  picked: false,
  pressed: false,
  toast: false,
  tool: "inspect",
};

const move = (at: number, name: string, ms: number) =>
  ({ at, set: { cursor: name, cursorMs: ms } }) satisfies Beat<ExtensionScene>;

const press = (at: number, after: Partial<ExtensionScene>) => [
  { at, set: { pressed: true } },
  { at: at + 110, set: { ...after, pressed: false } },
];

const beats: Beat<ExtensionScene>[] = [
  { at: 500, set: { keys: true } },
  { at: 1100, set: { bar: true, keys: false } },
  move(1500, target("headline"), 700),
  { at: 2000, set: { hover: "headline" } },
  move(2800, target("card"), 700),
  { at: 3250, set: { hover: "card" } },
  ...press(3900, { picked: true }),
  move(4500, '[aria-label^="Annotate"]', 500),
  ...press(5000, { tool: "arrow" }),
  move(5500, target("arrow-from"), 500),
  { at: 6100, set: { pressed: true } },
  { at: 6200, set: { arrow: "drawing", cursor: target("arrow-to"), cursorMs: 700 } },
  { at: 6950, set: { arrow: "done", pressed: false } },
  move(7300, '[aria-label^="Text"]', 500),
  ...press(7850, { tool: "text" }),
  move(8300, target("note"), 500),
  ...press(8850, { note: true }),
  move(10_000, '[aria-label^="Request"]', 600),
  ...press(10_650, { capturing: true }),
  { at: 10_950, set: { capturing: false, dialog: true } },
  { at: 11_300, set: { name: true } },
  move(12_500, target("file"), 500),
  ...press(13_050, {
    arrow: "none",
    bar: false,
    dialog: false,
    hover: "none",
    name: false,
    note: false,
    picked: false,
    toast: true,
    tool: "inspect",
  }),
  move(13_200, target("rest"), 1000),
  { at: 15_400, set: { toast: false } },
];

const Bar = ({ className, width }: { className?: string; width: number }) => (
  <span className={`block h-2 rounded-full bg-zinc-200 ${className ?? ""}`} style={{ width }} />
);

const PlayerCard = () => (
  <div
    className="absolute flex flex-col rounded-2xl bg-white p-4 shadow-[0_0_0_1px_rgb(0_0_0/0.06),0_8px_24px_-8px_rgb(0_0_0/0.18)]"
    data-target="card"
    style={placed(CARD)}
  >
    <div className="flex items-center gap-3">
      <span className="size-14 shrink-0 rounded-xl bg-[linear-gradient(135deg,#0ea5e9,#1e3a8a_70%)]" />
      <span className="flex min-w-0 flex-1 flex-col gap-2">
        <span className="text-[15px] leading-5 font-semibold tracking-tight text-zinc-900">
          Night Drive
        </span>
        <Bar width={84} />
      </span>
      <Heart className="size-4 text-zinc-400" strokeWidth={1.75} />
      <span className="grid size-9 place-items-center rounded-full bg-zinc-900 text-white">
        <Play className="ml-0.5 size-4 fill-current" strokeWidth={0} />
      </span>
    </div>
    <div className="mt-auto flex flex-col gap-1.5">
      <span className="relative h-1 rounded-full bg-zinc-200">
        <span className="absolute inset-y-0 left-0 w-[38%] rounded-full bg-zinc-900" />
        <span className="absolute top-1/2 left-[38%] size-3 -translate-1/2 rounded-full bg-zinc-900 ring-2 ring-white" />
      </span>
      <span className="flex justify-between font-mono text-[11px] text-zinc-500 tabular-nums">
        <span>1:24</span>
        <span>-2:28</span>
      </span>
    </div>
  </div>
);

const Page = () => (
  <>
    <div className="absolute top-4 right-10 left-10 flex items-center gap-3">
      <span className="size-5 rounded-md bg-zinc-900" />
      <Bar width={56} />
      <span className="flex-1" />
      <Bar width={40} />
      <Bar width={48} />
      <Bar width={36} />
      <span className="h-7 w-16 rounded-full bg-zinc-100" />
    </div>
    <div className="absolute flex flex-col gap-3" data-target="headline" style={placed(HEADLINE)}>
      <span className="text-[28px] leading-9 font-semibold tracking-tight text-zinc-900">
        Listen together.
      </span>
      <Bar width={208} />
      <Bar width={150} />
    </div>
    <PlayerCard />
    {[40, 232, 424].map((left) => (
      <div
        key={left}
        className="absolute top-[240px] flex h-36 w-44 flex-col gap-2.5 rounded-2xl bg-zinc-50 p-3"
        style={{ left }}
      >
        <span className="h-16 rounded-lg bg-zinc-200/70" />
        <Bar width={96} />
        <Bar className="bg-zinc-200/70" width={64} />
      </div>
    ))}
  </>
);

const Arrow = ({ instant, state }: { instant: boolean; state: ExtensionScene["arrow"] }) => {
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

const StaticMarks = () => (
  <>
    <svg className="absolute inset-0 size-full overflow-visible">
      <line
        className="uic-stroke"
        x1={ARROW_FROM.x}
        x2={ARROW_TO.x}
        y1={ARROW_FROM.y}
        y2={ARROW_TO.y}
      />
      <polygon
        className="uic-head"
        points={arrowHead(ARROW_FROM, ARROW_TO, 14)
          .map((corner) => `${corner.x},${corner.y}`)
          .join(" ")}
      />
    </svg>
    <span className="uic-note" style={{ left: NOTE.x, top: NOTE.y }}>
      {NOTE_TEXT}
    </span>
  </>
);

const Shot = () => (
  <span
    className="relative block overflow-hidden rounded bg-white"
    style={{ height: SHOT.height * SHOT_SCALE, width: SHOT.width * SHOT_SCALE }}
  >
    <span
      className="absolute top-0 left-0 block origin-top-left"
      style={{
        height: HEIGHT,
        scale: SHOT_SCALE,
        translate: `${-SHOT.x * SHOT_SCALE}px ${-SHOT.y * SHOT_SCALE}px`,
        width: WIDTH,
      }}
    >
      <PlayerCard />
      <StaticMarks />
    </span>
  </span>
);

const RequestDialog = ({ instant, named }: { instant: boolean; named: boolean }) => (
  <>
    <motion.div
      animate={{ opacity: 1 }}
      className="absolute inset-0 bg-(--uic-scrim)"
      exit={{ opacity: 0 }}
      initial={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
    />
    <motion.div
      animate={{ filter: "blur(0px)", opacity: 1, scale: 1 }}
      className="absolute top-1/2 left-1/2 flex w-[380px] -translate-1/2 flex-col gap-3 rounded-2xl bg-(--uic-bg) p-4 text-(--uic-fg) shadow-(--uic-shadow)"
      exit={{ filter: "blur(2px)", opacity: 0, scale: 0.96 }}
      initial={{ filter: "blur(2px)", opacity: 0, scale: 0.96 }}
      transition={{ duration: 0.25, ease: EASE_OUT }}
    >
      <div className="flex items-center justify-between">
        <span className="text-[15px] font-semibold tracking-tight">Request a component</span>
        <X className="size-4 text-(--uic-fg-2)" strokeWidth={1.8} />
      </div>
      <div className="relative flex h-[132px] items-center justify-center rounded-xl bg-(--uic-bg-2)">
        <Shot />
        <span className="absolute bottom-2 left-2 rounded-md bg-black/65 px-2 font-mono text-[11px] leading-4 text-white tabular-nums">
          {SHOT.width} × {SHOT.height}
        </span>
      </div>
      <span className="flex h-[38px] items-center rounded-[10px] border border-(--uic-accent) bg-(--uic-bg-2) px-3 text-sm shadow-[0_0_0_3px_var(--uic-accent-soft)]">
        {named ? (
          <Typed duration={1000} instant={instant} on={named} text="Springy mini player" />
        ) : (
          <span className="text-(--uic-fg-2)">Name it, like “Shutter button”</span>
        )}
      </span>
      <div className="flex items-center justify-between border-t border-(--uic-border) pt-3">
        <span className="text-xs whitespace-nowrap text-(--uic-fg-2)">
          Posted publicly on GitHub
        </span>
        <span className="flex gap-1.5">
          <span className="flex h-8 items-center rounded-full bg-(--uic-bg-2) px-3.5 text-[13px] font-medium">
            Back
          </span>
          <span
            className="flex h-8 items-center rounded-full bg-(--uic-accent) px-3.5 whitespace-nowrap text-[13px] font-medium text-white"
            data-target="file"
          >
            File request
          </span>
        </span>
      </div>
    </motion.div>
  </>
);

const Toast = () => (
  <motion.div
    animate={{ opacity: 1, scale: 1, y: 0 }}
    className="absolute right-6 bottom-6 flex items-center gap-3 rounded-[14px] bg-(--uic-bg) py-3 pr-4 pl-3.5 text-(--uic-fg) shadow-(--uic-shadow)"
    exit={{ opacity: 0, scale: 0.98, transition: { duration: 0.2, ease: "easeIn" }, y: 6 }}
    initial={{ opacity: 0, scale: 0.97, y: 12 }}
    transition={{ duration: 0.3, ease: EASE_OUT }}
  >
    <span className="grid size-[22px] place-items-center rounded-full bg-(--uic-accent) text-white">
      <Check className="size-3.5" strokeWidth={2.5} />
    </span>
    <span className="flex flex-col">
      <span className="text-sm font-medium">Request filed</span>
      <span className="text-xs text-(--uic-fg-2)">Public on GitHub</span>
    </span>
    <span className="ml-2 text-[13px] font-medium text-(--uic-accent)">View</span>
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

const Overlay = ({ instant, scene }: { instant: boolean; scene: ExtensionScene }) => {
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
          className="uic-surface"
          data-active={capturing ? "" : undefined}
          data-dim={capturing && !scene.picked ? "" : undefined}
          data-hovering={scene.hover === "none" ? undefined : ""}
        >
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
        {scene.note ? (
          <span className="uic-note" style={{ left: NOTE.x, top: NOTE.y }}>
            <Typed duration={900} instant={instant} on={scene.note} text={NOTE_TEXT} />
          </span>
        ) : null}
      </div>
      {scene.bar && !scene.dialog ? (
        <CaptureBar
          action={{ icon: <ArrowUp />, label: "Request", onPress: noop }}
          tool={scene.tool}
          visible={false}
          onGroup={noop}
          onInspect={noop}
          onTool={noop}
          onVisible={noop}
        />
      ) : null}
      <AnimatePresence>
        {scene.keys ? <Keys key="keys" /> : null}
        {scene.dialog ? <RequestDialog key="dialog" instant={instant} named={scene.name} /> : null}
        {scene.toast ? <Toast key="toast" /> : null}
      </AnimatePresence>
    </div>
  );
};

/** The extension at work on a page: snap to an element, mark it up, file it as a request. */
export const ExtensionDemo = () => {
  const { outerRef, playing } = useStagePlayback();
  const scene = useTimeline({ beats, initial, length: 16_000, playing, poster: 9900 });

  return (
    <DemoStage
      height={HEIGHT}
      label="A web page with a music player card. The UICapsule bar opens at the bottom, the card is selected, an arrow and a note mark its scrubber, and the selection is filed as a component request."
      outerRef={outerRef}
      width={WIDTH}
    >
      <style>{inspectorCss}</style>
      <div className="absolute inset-0 overflow-hidden rounded-xl bg-white shadow-[0_0_0_1px_rgb(0_0_0/0.08)] dark:shadow-[0_0_0_1px_rgb(255_255_255/0.12)]">
        <div className="flex h-9 items-center gap-2 border-b border-zinc-200/80 bg-zinc-50 px-3.5">
          <span className="size-2.5 rounded-full bg-[#ff5f57]" />
          <span className="size-2.5 rounded-full bg-[#febc2e]" />
          <span className="size-2.5 rounded-full bg-[#28c840]" />
          <span className="mx-auto flex h-6 w-60 items-center justify-center gap-1.5 rounded-md bg-white text-xs text-zinc-500 shadow-[0_0_0_1px_rgb(0_0_0/0.06)]">
            <Lock className="size-3" strokeWidth={2} />
            radio.example/listen
          </span>
          <span className="w-12" />
        </div>
        <div className="absolute inset-x-0 top-9 bottom-0">
          <Page />
          <span
            className="absolute size-0"
            data-target="arrow-from"
            style={{ left: ARROW_FROM.x, top: ARROW_FROM.y }}
          />
          <span
            className="absolute size-0"
            data-target="arrow-to"
            style={{ left: ARROW_TO.x, top: ARROW_TO.y }}
          />
          <span
            className="absolute size-0"
            data-target="note"
            style={{ left: NOTE.x + 4, top: NOTE.y + 10 }}
          />
          <span className="absolute size-0" data-target="rest" style={{ left: 236, top: 196 }} />
          <Overlay instant={!playing} scene={scene} />
        </div>
      </div>
      <DemoCursor duration={scene.cursorMs} pressed={scene.pressed} target={scene.cursor} />
    </DemoStage>
  );
};
