"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { assetUrl } from "#/lib/assets.ts";

import { DemoCursor, DemoStage, useStagePlayback } from "./demo-stage.tsx";
import { useTimeline } from "./demo-timeline.ts";
import { Typed } from "./demo-typed.tsx";

import type { ReactNode } from "react";
import type { Beat } from "./demo-timeline.ts";

type Step = "done" | "off" | "run";

interface McpScene {
  answer: boolean;
  bash: Step;
  cursor: string;
  cursorMs: number;
  get: Step;
  hover: boolean;
  picked: boolean;
  pressed: boolean;
  prompt: boolean;
  search: Step;
  skill: Step;
}

const WIDTH = 640;
const HEIGHT = 470;
const ACCENT = "oklch(0.684 0.207 37)";

const TILES = [
  { cover: "ios-volume-slider/ios-volume-slider.jpg", name: "iOS Volume Slider" },
  { cover: "volume-control/volume-control.20261126.jpg", name: "Volume Control" },
  { cover: "radial-slider/radial-slider.jpg", name: "Radial Slider" },
];

const target = (name: string) => `[data-target="${name}"]`;

const initial: McpScene = {
  answer: false,
  bash: "off",
  cursor: target("rest"),
  cursorMs: 0,
  get: "off",
  hover: false,
  picked: false,
  pressed: false,
  prompt: false,
  search: "off",
  skill: "off",
};

const beats: Beat<McpScene>[] = [
  { at: 300, set: { prompt: true } },
  { at: 2000, set: { search: "run" } },
  { at: 2700, set: { search: "done" } },
  { at: 3200, set: { cursor: target("tile"), cursorMs: 800 } },
  { at: 3900, set: { hover: true } },
  { at: 4400, set: { pressed: true } },
  { at: 4510, set: { picked: true, pressed: false } },
  { at: 5100, set: { get: "run" } },
  { at: 5800, set: { get: "done" } },
  { at: 6000, set: { cursor: target("rest"), cursorMs: 1000 } },
  { at: 6100, set: { bash: "run" } },
  { at: 7100, set: { bash: "done" } },
  { at: 7400, set: { skill: "run" } },
  { at: 8000, set: { skill: "done" } },
  { at: 8300, set: { answer: true } },
];

const Row = ({ children }: { children: ReactNode }) => (
  <motion.div
    animate={{ height: "auto", opacity: 1 }}
    className="overflow-hidden"
    exit={{ opacity: 0, transition: { duration: 0.25 } }}
    initial={{ height: 0, opacity: 0 }}
    transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
  >
    <div className="pb-3.5">{children}</div>
  </motion.div>
);

const Call = ({
  args,
  mcp = false,
  name,
  result,
  step,
}: {
  args: string;
  mcp?: boolean;
  name: string;
  result: string;
  step: Step;
}) => (
  <div className="flex flex-col">
    <span className="flex gap-2.5">
      <motion.span
        animate={step === "run" ? { opacity: [1, 0.25, 1] } : { opacity: 1 }}
        className="mt-[7px] size-1.5 shrink-0 rounded-full"
        style={{ background: step === "run" ? "#a1a1aa" : "#4ade80" }}
        transition={step === "run" ? { duration: 0.9, repeat: Infinity } : { duration: 0.2 }}
      />
      <span className="truncate">
        {mcp ? <span className="text-zinc-500">uicapsule · </span> : null}
        <span className="font-semibold text-white">{name}</span>
        <span className="text-zinc-500">({args})</span>
      </span>
    </span>
    <AnimatePresence initial={false}>
      {step === "done" && result !== "" ? (
        <motion.span
          animate={{ height: "auto", opacity: 1 }}
          className="block overflow-hidden pl-4 text-zinc-500"
          initial={{ height: 0, opacity: 0 }}
          transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
        >
          └ {result}
        </motion.span>
      ) : null}
    </AnimatePresence>
  </div>
);

const Gallery = ({ hover, picked }: { hover: boolean; picked: boolean }) => (
  <div className="ml-4 grid grid-cols-3 gap-px overflow-hidden rounded-lg bg-white/10 ring-1 ring-white/10">
    {TILES.map((tile, index) => {
      const focused = index === 0 && (hover || picked);

      return (
        <div
          key={tile.cover}
          className="flex flex-col gap-2 bg-[#121214] p-2"
          data-target={index === 0 ? "tile" : undefined}
        >
          <span
            className="relative block aspect-video overflow-hidden rounded-[3px] transition-shadow duration-200"
            style={{ boxShadow: picked && index === 0 ? `0 0 0 2px ${ACCENT}` : "none" }}
          >
            <Image alt="" className="object-cover" fill sizes="180px" src={assetUrl(tile.cover)} />
          </span>
          <span className="flex justify-between gap-2 font-mono text-[10px] leading-3 uppercase">
            <span
              className="truncate transition-colors duration-200"
              style={{ color: focused ? ACCENT : "#d4d4d8" }}
            >
              {tile.name}
            </span>
            <span className="text-zinc-600">{String(index + 1).padStart(3, "0")}</span>
          </span>
        </div>
      );
    })}
  </div>
);

const useFollow = () => {
  const [viewport, setViewport] = useState<HTMLDivElement | null>(null);
  const [content, setContent] = useState<HTMLDivElement | null>(null);
  const [offset, setOffset] = useState(0);

  useEffect(() => {
    if (viewport === null || content === null) {
      return () => {
        setOffset(0);
      };
    }

    const observer = new ResizeObserver(() => {
      setOffset(Math.min(0, viewport.clientHeight - content.offsetHeight));
    });

    observer.observe(viewport);
    observer.observe(content);

    return () => {
      observer.disconnect();
    };
  }, [content, viewport]);

  return { offset, setContent, setViewport };
};

const Transcript = ({ instant, scene }: { instant: boolean; scene: McpScene }) => {
  const { offset, setContent, setViewport } = useFollow();

  return (
    <div
      ref={setViewport}
      className="absolute inset-x-5 top-[52px] bottom-1.5 overflow-hidden font-[ui-monospace,SFMono-Regular,Menlo,monospace] text-[12.5px] leading-5 text-zinc-300"
    >
      <div ref={setContent} style={{ translate: `0 ${offset}px` }}>
        <AnimatePresence>
          {scene.prompt ? (
            <Row key="prompt">
              <span className="flex gap-2.5">
                <span style={{ color: ACCENT }}>›</span>
                <span className="text-white">
                  <Typed
                    duration={1400}
                    instant={instant}
                    on={scene.prompt}
                    text="Find a volume slider on uicapsule and add it to settings"
                  />
                </span>
              </span>
            </Row>
          ) : null}
          {scene.search === "off" ? null : (
            <Row key="search">
              <div className="flex flex-col gap-2">
                <Call
                  args='"volume slider"'
                  mcp
                  name="search_components"
                  result=""
                  step={scene.search}
                />
                <AnimatePresence initial={false}>
                  {scene.search === "done" ? (
                    <motion.div
                      animate={{ height: "auto", opacity: 1 }}
                      className="overflow-hidden"
                      initial={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                    >
                      <Gallery hover={scene.hover} picked={scene.picked} />
                    </motion.div>
                  ) : null}
                </AnimatePresence>
              </div>
            </Row>
          )}
          {scene.get === "off" ? null : (
            <Row key="get">
              <Call
                args='"ios-volume-slider"'
                mcp
                name="get_component"
                result="2 files, depends on motion"
                step={scene.get}
              />
            </Row>
          )}
          {scene.bash === "off" ? null : (
            <Row key="bash">
              <Call
                args="npx shadcn add @uicapsule/ios-volume-slider"
                name="Bash"
                result="Created components/ios-volume-slider.tsx"
                step={scene.bash}
              />
            </Row>
          )}
          {scene.skill === "off" ? null : (
            <Row key="skill">
              <Call
                args="better-motion"
                name="Skill"
                result="Checked the spring and reduced motion"
                step={scene.skill}
              />
            </Row>
          )}
          {scene.answer ? (
            <Row key="answer">
              <span className="text-white">
                <Typed
                  duration={900}
                  instant={instant}
                  on={scene.answer}
                  text="Added the iOS volume slider to Settings."
                />
              </span>
            </Row>
          ) : null}
        </AnimatePresence>
      </div>
    </div>
  );
};

/** A coding agent using the MCP server: search the gallery, pick a component, install it, polish it. */
export const McpDemo = () => {
  const { outerRef, playing } = useStagePlayback();
  const scene = useTimeline({ beats, initial, length: 12_500, playing, poster: 11_000 });

  return (
    <DemoStage
      height={HEIGHT}
      label="A coding agent in a terminal. Asked for a volume slider, it searches UICapsule and shows three components as a gallery. The iOS Volume Slider is picked, the agent fetches it with get_component, installs it with the shadcn command, and checks its motion with the better-motion skill."
      outerRef={outerRef}
      width={WIDTH}
    >
      <div className="absolute inset-0 overflow-hidden rounded-xl bg-[#0b0b0c] shadow-[0_0_0_1px_rgb(0_0_0/0.08)] dark:shadow-[0_0_0_1px_rgb(255_255_255/0.12)]">
        <div className="relative flex h-9 items-center gap-2 border-b border-white/[0.07] px-3.5">
          <span className="size-2.5 rounded-full bg-white/15" />
          <span className="size-2.5 rounded-full bg-white/15" />
          <span className="size-2.5 rounded-full bg-white/15" />
          <span className="absolute inset-x-0 text-center font-[ui-monospace,SFMono-Regular,Menlo,monospace] text-xs text-zinc-500">
            ~/acme-app
          </span>
        </div>
        <Transcript instant={!playing} scene={scene} />
        <span className="absolute size-0" data-target="rest" style={{ left: 700, top: 540 }} />
      </div>
      <DemoCursor duration={scene.cursorMs} pressed={scene.pressed} target={scene.cursor} />
    </DemoStage>
  );
};
