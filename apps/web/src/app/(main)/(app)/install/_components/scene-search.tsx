"use client";

import { useRef } from "react";
import Image from "next/image";
import { ArrowLeftIcon, ArrowUpRightIcon, CheckIcon, CopyIcon, SparklesIcon } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { Badge } from "@repo/ui/components/badge";
import { Button } from "@repo/ui/components/button";
import { Input } from "@repo/ui/components/input";
import { Logo } from "@repo/ui/components/logo";
import { Spinner } from "@repo/ui/components/spinner";
import { useVideoPlayback } from "@repo/ui/hooks/use-video-playback";
import { cn } from "@repo/ui/lib/utils";
import { mcpTool } from "#/lib/agent/mcp-tools.ts";
import { assetUrl } from "#/lib/assets.ts";

import { DemoCursor, DemoStage } from "./demo-stage.tsx";
import { useTimeline } from "./demo-timeline.ts";
import { Typed, TypedBlock } from "./demo-typed.tsx";
import {
  EASE_OUT,
  PRESS_MS,
  Rest,
  STAGE_HEIGHT,
  STAGE_WIDTH,
  Window,
  WindowTitle,
  move,
  press,
  restPointer,
  useFollow,
} from "./scene-parts.tsx";

import type { ReactNode } from "react";
import type { Beat } from "./demo-timeline.ts";
import type { Pointer, SceneProps } from "./scene-parts.tsx";

type Step = "done" | "off" | "run";

interface SearchState extends Pointer {
  answer: boolean;
  followUp: boolean;
  get: Step;
  handoff: "idle" | "sending" | "sent";
  hover: boolean;
  prompt: boolean;
  search: Step;
  view: "detail" | "grid";
}

const LENGTH = 15_600;

const PICK = {
  cover: "components/ios-volume-slider/ios-volume-slider",
  description:
    "iOS-style vertical volume slider — drag past the top and the bar stretches, past the bottom it squashes, with sigmoid rubber-band resistance and a spring back.",
  install: "npx shadcn@latest add https://www.uicapsule.com/r/ios-volume-slider.json",
  name: "iOS Volume Slider",
  tags: ["controls", "skeuomorphism"],
};

const THREAD_WIDTH = 900;
const THREAD_SCALE = STAGE_WIDTH / THREAD_WIDTH;
const THREAD_HEIGHT = (STAGE_HEIGHT - 36) / THREAD_SCALE;

const OTHERS = [
  { cover: "components/volume-control/volume-control.20261126", name: "Volume Control" },
  { cover: "components/radial-slider/radial-slider", name: "Radial Slider" },
];

const initial: SearchState = {
  ...restPointer,
  answer: false,
  followUp: false,
  get: "off",
  handoff: "idle",
  hover: false,
  prompt: false,
  search: "off",
  view: "grid",
};

const beats: Beat<SearchState>[] = [
  { at: 300, set: { prompt: true } },
  { at: 1900, set: { search: "run" } },
  { at: 2700, set: { search: "done" } },
  move(3300, "pick", 800),
  { at: 4000, set: { hover: true } },
  ...press(4700),
  { at: 4700 + PRESS_MS, set: { hover: false, view: "detail" } },
  move(5700, "use", 700),
  ...press(6700),
  { at: 6700 + PRESS_MS, set: { handoff: "sending" } },
  { at: 7500, set: { handoff: "sent" } },
  move(7700, "rest", 1000),
  { at: 8100, set: { followUp: true } },
  { at: 9000, set: { get: "run" } },
  { at: 10_300, set: { get: "done" } },
  { at: 10_800, set: { answer: true } },
];

const CoverClip = ({ src }: { src: string }) => {
  const video = useRef<HTMLVideoElement>(null);
  useVideoPlayback(video, true);

  return (
    <video
      ref={video}
      className="absolute inset-0 size-full object-cover"
      loop
      muted
      playsInline
      src={src}
    />
  );
};

const Cover = ({
  className,
  cover,
  live,
}: {
  className?: string;
  cover: string;
  live: boolean;
}) => (
  <div className={cn("bg-muted relative aspect-video w-full overflow-hidden", className)}>
    <Image alt="" className="object-cover" fill sizes="440px" src={assetUrl(`${cover}.jpg`)} />
    {live ? <CoverClip src={assetUrl(`${cover}.mp4`)} /> : null}
  </div>
);

const Card = ({
  cover,
  first = false,
  hover = false,
  index,
  live,
  name,
}: {
  cover: string;
  first?: boolean;
  hover?: boolean;
  index: number;
  live: boolean;
  name: string;
}) => (
  <div
    className="bg-background flex flex-col justify-between gap-3 p-3 text-left shadow-[0_0_0_1px_var(--color-border)]"
    data-target={first ? "pick" : undefined}
  >
    <Cover className={first ? "aspect-auto flex-1" : undefined} cover={cover} live={live} />
    <span className="flex justify-between gap-2 font-mono text-xs uppercase">
      <span className="truncate">{name}</span>
      <span className={cn("transition", hover ? "text-primary" : "text-muted-foreground")}>
        {String(index + 1).padStart(3, "0")}
      </span>
    </span>
  </div>
);

const Grid = ({ hover, live }: { hover: boolean; live: boolean }) => (
  <>
    <div className="flex h-12 items-center gap-2 border-b bg-(image:--background-stripe) bg-size-[10px_10px] px-2">
      <Input
        size="sm"
        className="h-8 flex-1"
        variant="solid"
        readOnly
        tabIndex={-1}
        value="volume slider"
      />
    </div>
    <div className="grid grid-cols-3 gap-px overflow-hidden [&>*:first-child]:col-span-2 [&>*:first-child]:row-span-2">
      <Card cover={PICK.cover} first hover={hover} index={0} live={live} name={PICK.name} />
      {OTHERS.map((entry, index) => (
        <Card
          key={entry.cover}
          cover={entry.cover}
          index={index + 1}
          live={false}
          name={entry.name}
        />
      ))}
    </div>
  </>
);

const Detail = ({ handoff, live }: { handoff: SearchState["handoff"]; live: boolean }) => (
  <div className="flex flex-col">
    <div className="flex h-12 items-center gap-2 border-b px-2">
      <Button aria-label="Back" size="icon-sm" tabIndex={-1} variant="ghost">
        <ArrowLeftIcon />
      </Button>
      <span className="cap-center truncate font-mono text-sm uppercase">{PICK.name}</span>
    </div>
    <div className="grid grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <div className="p-3">
        <Cover cover={PICK.cover} live={live} />
      </div>
      <div className="flex flex-col gap-4 py-3 pr-4 pl-1">
        <p className="text-sm text-pretty">{PICK.description}</p>
        <ul className="flex flex-wrap gap-1">
          {PICK.tags.map((tag) => (
            <li key={tag}>
              <Badge variant="secondary">{tag}</Badge>
            </li>
          ))}
        </ul>
        <div className="bg-muted flex items-center gap-2 rounded-md py-1 pr-1 pl-3">
          <code className="cap-center min-w-0 flex-1 truncate text-xs">{PICK.install}</code>
          <Button aria-label="Copy" size="icon-sm" tabIndex={-1} variant="ghost">
            <CopyIcon className="text-muted-foreground size-3.5" />
          </Button>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            data-target="use"
            disabled={handoff !== "idle"}
            loading={handoff === "sending"}
            tabIndex={-1}
          >
            {handoff === "sent" ? (
              <CheckIcon data-icon="inline-start" />
            ) : (
              <SparklesIcon data-icon="inline-start" />
            )}
            {handoff === "sent" ? "Sent to the chat" : "Use this component"}
          </Button>
          <Button tabIndex={-1} variant="outline">
            Open on UICapsule
            <ArrowUpRightIcon data-icon="inline-end" />
          </Button>
        </div>
      </div>
    </div>
  </div>
);

const Row = ({ children, className }: { children: ReactNode; className?: string }) => (
  <motion.div
    animate={{ height: "auto", opacity: 1 }}
    className="overflow-hidden"
    exit={{ opacity: 0, transition: { duration: 0.2 } }}
    initial={{ height: 0, opacity: 0 }}
    transition={{ duration: 0.35, ease: EASE_OUT }}
  >
    <div className={cn("flex pb-3", className)}>{children}</div>
  </motion.div>
);

const Bubble = ({ children }: { children: ReactNode }) => (
  <span className="bg-muted text-foreground ml-auto max-w-[78%] rounded-2xl px-3.5 py-2 text-sm leading-5">
    {children}
  </span>
);

const ToolCall = ({ name, step }: { name: string; step: Step }) => (
  <span className="text-muted-foreground flex items-center gap-2 text-sm">
    <span className="bg-background flex size-6 items-center justify-center rounded-md border shrink-0">
      <Logo className="text-foreground size-4" />
    </span>
    <span className="text-foreground cap-center">UICapsule</span>
    <code className="cap-center text-xs">{name}</code>
    {step === "run" ? (
      <Spinner className="size-3.5" />
    ) : (
      <CheckIcon className="size-3.5 shrink-0" />
    )}
  </span>
);

const Thread = ({ live, scene }: { live: boolean; scene: SearchState }) => {
  const { offset, setContent, setViewport } = useFollow();

  return (
    <div
      className="absolute top-0 left-0 origin-top-left"
      style={{ height: THREAD_HEIGHT, scale: THREAD_SCALE, width: THREAD_WIDTH }}
    >
      <div
        ref={setViewport}
        className="absolute inset-x-10 top-5 bottom-0 overflow-hidden"
        style={{
          maskImage: offset < 0 ? "linear-gradient(to bottom, transparent, black 32px)" : undefined,
        }}
      >
        <div
          ref={setContent}
          className="transition-[translate] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
          style={{ translate: `0 ${offset}px` }}
        >
          <AnimatePresence>
            {scene.prompt ? (
              <Row key="prompt">
                <Bubble>
                  <Typed
                    duration={1300}
                    instant={!live}
                    on={scene.prompt}
                    text="Find me a volume slider that feels like iOS"
                  />
                </Bubble>
              </Row>
            ) : null}
            {scene.search === "off" ? null : (
              <Row key="search" className="flex-col gap-2.5">
                <ToolCall name={mcpTool.search} step={scene.search} />
                <AnimatePresence initial={false}>
                  {scene.search === "done" ? (
                    <motion.div
                      animate={{ height: "auto", opacity: 1 }}
                      className="overflow-hidden"
                      initial={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.45, ease: EASE_OUT }}
                    >
                      <div className="bg-background m-px overflow-hidden rounded-lg border">
                        <AnimatePresence initial={false} mode="popLayout">
                          <motion.div
                            key={scene.view}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            initial={{ opacity: 0 }}
                            transition={{ duration: 0.18 }}
                          >
                            {scene.view === "grid" ? (
                              <Grid hover={scene.hover} live={live} />
                            ) : (
                              <Detail handoff={scene.handoff} live={live} />
                            )}
                          </motion.div>
                        </AnimatePresence>
                      </div>
                    </motion.div>
                  ) : null}
                </AnimatePresence>
              </Row>
            )}
            {scene.followUp ? (
              <Row key="follow-up">
                <Bubble>
                  Add the iOS Volume Slider component from UICapsule to this project: call{" "}
                  {mcpTool.details} with id &quot;ios-volume-slider&quot; for its files and
                  dependencies, then install it.
                </Bubble>
              </Row>
            ) : null}
            {scene.get === "off" ? null : (
              <Row key="get">
                <ToolCall name={mcpTool.details} step={scene.get} />
              </Row>
            )}
            {scene.answer ? (
              <Row key="answer">
                <span className="text-foreground block w-full text-sm leading-6">
                  <TypedBlock
                    duration={1200}
                    instant={!live}
                    on={scene.answer}
                    text="Installed with the shadcn command, into uicapsule/ios-volume-slider/."
                  />
                </span>
              </Row>
            ) : null}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
};

const SearchScene = ({ onLoop, playing }: SceneProps) => {
  const scene = useTimeline({ beats, initial, length: LENGTH, onLoop, playing, poster: 5600 });

  return (
    <DemoStage
      height={STAGE_HEIGHT}
      label="A chat with an agent. Asked for a volume slider that feels like iOS, it searches UICapsule and the results open as a gallery of three components. The iOS Volume Slider is opened, Use this component sends it to the chat, and the agent fetches and installs it."
      width={STAGE_WIDTH}
    >
      <Window bar={<WindowTitle>New chat</WindowTitle>}>
        <Thread live={playing} scene={scene} />
        <Rest />
      </Window>
      <DemoCursor duration={scene.cursorMs} pressed={scene.pressed} target={scene.cursor} />
    </DemoStage>
  );
};

/** The gallery tools in a chat host that renders MCP Apps: search, browse, pick, install. */
export const searchDemo = { Scene: SearchScene, length: LENGTH };
