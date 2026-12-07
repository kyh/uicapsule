"use client";

import { AnimatePresence, motion } from "motion/react";
import { mcpTool } from "#/lib/agent/mcp-tools.ts";

import { DemoStage } from "./demo-stage.tsx";
import { useTimeline } from "./demo-timeline.ts";
import { TypedBlock } from "./demo-typed.tsx";
import { EASE_OUT, STAGE_HEIGHT, STAGE_WIDTH, useFollow } from "./scene-parts.tsx";

import type { ReactNode } from "react";
import type { Beat } from "./demo-timeline.ts";
import type { SceneProps } from "./scene-parts.tsx";

const ACCENT = "var(--primary)";
const TYPE_MS = 26;
const PAUSE_MS = 420;

type Line =
  | { kind: "answer"; text: string }
  | {
      args: string;
      detail?: ReactNode;
      kind: "call";
      mcp?: boolean;
      name: string;
      result: string;
      runMs: number;
    }
  | { kind: "prompt"; text: string };

interface AgentState {
  done: number;
  shown: number;
}

const initial: AgentState = { done: 0, shown: 0 };

const lineMs = (line: Line) => (line.kind === "call" ? line.runMs : line.text.length * TYPE_MS);

const plan = (lines: Line[]) => {
  const beats: Beat<AgentState>[] = [];
  let at = 300;

  for (const [index, line] of lines.entries()) {
    const settled = at + lineMs(line);

    beats.push({ at, set: { shown: index + 1 } }, { at: settled, set: { done: index + 1 } });
    at = settled + PAUSE_MS;
  }

  return { beats, length: at + 2600, poster: at };
};

const Row = ({ children }: { children: ReactNode }) => (
  <motion.div
    animate={{ height: "auto", opacity: 1 }}
    className="overflow-hidden"
    exit={{ opacity: 0, transition: { duration: 0.25 } }}
    initial={{ height: 0, opacity: 0 }}
    transition={{ duration: 0.3, ease: EASE_OUT }}
  >
    <div className="pb-3.5">{children}</div>
  </motion.div>
);

const Call = ({ done, line }: { done: boolean; line: Extract<Line, { kind: "call" }> }) => (
  <div className="flex flex-col">
    <span className="flex gap-2.5">
      <motion.span
        animate={done ? { opacity: 1 } : { opacity: [1, 0.25, 1] }}
        className="mt-[7px] size-1.5 shrink-0 rounded-full"
        style={{ background: done ? "#4ade80" : "#a1a1aa" }}
        transition={done ? { duration: 0.2 } : { duration: 0.9, repeat: Infinity }}
      />
      <span className="truncate">
        {line.mcp === true ? <span className="text-zinc-500">uicapsule · </span> : null}
        <span className="font-semibold text-white">{line.name}</span>
        <span className="text-zinc-500">({line.args})</span>
      </span>
    </span>
    <AnimatePresence initial={false}>
      {done ? (
        <motion.div
          animate={{ height: "auto", opacity: 1 }}
          className="overflow-hidden pl-4 text-zinc-500"
          initial={{ height: 0, opacity: 0 }}
          transition={{ duration: 0.25, ease: EASE_OUT }}
        >
          <span className="block">└ {line.result}</span>
          {line.detail}
        </motion.div>
      ) : null}
    </AnimatePresence>
  </div>
);

const Transcript = ({
  instant,
  lines,
  scene,
}: {
  instant: boolean;
  lines: Line[];
  scene: AgentState;
}) => {
  const { offset, setContent, setViewport } = useFollow();

  return (
    <div
      ref={setViewport}
      className="absolute inset-x-6 top-[54px] bottom-2 overflow-hidden font-[ui-monospace,SFMono-Regular,Menlo,monospace] text-[13px] leading-[21px] text-zinc-300"
      style={{
        maskImage: offset < 0 ? "linear-gradient(to bottom, transparent, black 28px)" : undefined,
      }}
    >
      <div
        ref={setContent}
        className="transition-[translate] duration-300 ease-out"
        style={{ translate: `0 ${offset}px` }}
      >
        <AnimatePresence>
          {lines.slice(0, scene.shown).map((line, index) => {
            if (line.kind === "call") {
              return (
                <Row key={line.name + line.args}>
                  <Call done={index < scene.done} line={line} />
                </Row>
              );
            }

            return (
              <Row key={line.text}>
                <span className="flex gap-2.5">
                  {line.kind === "prompt" ? <span style={{ color: ACCENT }}>›</span> : null}
                  <span className="min-w-0 flex-1 text-white">
                    <TypedBlock
                      duration={lineMs(line)}
                      instant={instant}
                      on={index < scene.shown}
                      text={line.text}
                    />
                  </span>
                </span>
              </Row>
            );
          })}
        </AnimatePresence>
      </div>
    </div>
  );
};

const AgentScene = ({
  label,
  lines,
  onLoop,
  playing,
  script,
}: SceneProps & { label: string; lines: Line[]; script: ReturnType<typeof plan> }) => {
  const scene = useTimeline({
    beats: script.beats,
    initial,
    length: script.length,
    onLoop,
    playing,
    poster: script.poster,
  });

  return (
    <DemoStage height={STAGE_HEIGHT} label={label} width={STAGE_WIDTH}>
      <div className="absolute inset-0 overflow-hidden rounded-xl bg-[#0b0b0c] shadow-[0_0_0_1px_rgb(0_0_0/0.08)] dark:shadow-[0_0_0_1px_rgb(255_255_255/0.12)]">
        <div className="relative flex h-9 items-center gap-2 border-b border-white/[0.07] px-3.5">
          <span className="size-2.5 rounded-full bg-white/15" />
          <span className="size-2.5 rounded-full bg-white/15" />
          <span className="size-2.5 rounded-full bg-white/15" />
          <span className="absolute inset-x-0 text-center font-[ui-monospace,SFMono-Regular,Menlo,monospace] text-xs text-zinc-500">
            ~/acme-app
          </span>
        </div>
        <Transcript instant={!playing} lines={lines} scene={scene} />
      </div>
    </DemoStage>
  );
};

const Diff = ({ lines }: { lines: { sign: "-" | "+"; text: string }[] }) => (
  <span className="mt-1.5 mb-0.5 block overflow-hidden rounded-md bg-white/[0.04] py-1.5">
    {lines.map((line) => (
      <span
        key={line.sign + line.text}
        className="block truncate px-3"
        style={{
          background: line.sign === "+" ? "rgb(74 222 128 / 0.1)" : "rgb(248 113 113 / 0.1)",
          color: line.sign === "+" ? "#86efac" : "#fca5a5",
        }}
      >
        {line.sign} {line.text}
      </span>
    ))}
  </span>
);

const buildLines: Line[] = [
  { kind: "prompt", text: "Build my latest UICapsule reference" },
  {
    args: 'kind: "reference", mineOnly: true, limit: 1',
    kind: "call",
    mcp: true,
    name: mcpTool.search,
    result: "Springy mini player, saved from radio.example",
    runMs: 700,
  },
  {
    args: 'id: "ref_8c1f04b27d5ae936"',
    kind: "call",
    mcp: true,
    name: mcpTool.details,
    result: "1 screenshot, 2 tags, styles of 14 elements",
    runMs: 800,
  },
  {
    args: "springy-mini-player/preview.tsx",
    kind: "call",
    name: "Write",
    result: "148 lines",
    runMs: 1100,
  },
  {
    args: 'for: "component", slug: "springy-mini-player"',
    kind: "call",
    mcp: true,
    name: mcpTool.uploads,
    result: "Build reserved, with the bundling rules",
    runMs: 600,
  },
  {
    args: "npx esbuild@0.28 preview.tsx --bundle …",
    kind: "call",
    name: "Bash",
    result: "dist/index.js 6.1 kB",
    runMs: 900,
  },
  {
    args: 'for: "component", build: "…", files: 3',
    kind: "call",
    mcp: true,
    name: mcpTool.uploads,
    result: "3 signed URLs, a curl command for each",
    runMs: 600,
  },
  {
    args: "curl -fsS -X PUT … × 3",
    kind: "call",
    name: "Bash",
    result: "Uploaded index.js, index.css, source/preview.tsx",
    runMs: 900,
  },
  {
    args: 'slug: "springy-mini-player", referenceId: "ref_8c1f…", …',
    kind: "call",
    mcp: true,
    name: mcpTool.publish,
    result: "Live at /preview-frame/u/kai/springy-mini-player?key=…, private",
    runMs: 700,
  },
  {
    kind: "answer",
    text: "Published, and the reference is marked built. It's private: the keyed link above opens it.",
  },
];

const skillLines: Line[] = [
  { kind: "prompt", text: "Review the animations on the checkout sheet and fix what's off" },
  {
    args: "better-motion",
    kind: "call",
    name: "Skill",
    result: "Loaded from uicapsule",
    runMs: 700,
  },
  {
    args: "components/checkout-sheet.tsx",
    kind: "call",
    name: "Read",
    result: "212 lines, 3 transitions",
    runMs: 800,
  },
  {
    args: "components/checkout-sheet.tsx",
    detail: (
      <Diff
        lines={[
          { sign: "-", text: "transition: all 400ms ease-in-out;" },
          { sign: "+", text: "transition: translate 300ms cubic-bezier(0.2, 0, 0, 1);" },
          { sign: "-", text: "initial={{ opacity: 0, scale: 0 }}" },
          { sign: "+", text: "initial={{ opacity: 0, scale: 0.98 }}" },
        ]}
      />
    ),
    kind: "call",
    name: "Edit",
    result: "2 changes",
    runMs: 1300,
  },
  {
    kind: "answer",
    text: "Fixed 2 issues: the sheet transitioned every property, and its content scaled up from nothing.",
  },
];

const buildScript = plan(buildLines);
const skillScript = plan(skillLines);

const AgentBuildScene = (props: SceneProps) => (
  <AgentScene
    {...props}
    label="A coding agent in a terminal, asked to build the latest UICapsule reference. It finds the reference, reads its screenshot, tags and styles, writes the component, reserves a build, bundles it, uploads three files and publishes it to the account, private."
    lines={buildLines}
    script={buildScript}
  />
);

const SkillsScene = (props: SceneProps) => (
  <AgentScene
    {...props}
    label="A coding agent in a terminal, asked to review the animations on a checkout sheet. It loads the better-motion skill from UICapsule, reads the component and fixes two transitions."
    lines={skillLines}
    script={skillScript}
  />
);

/** An agent building one of the user's references and publishing it to their account. */
export const agentBuildDemo = { Scene: AgentBuildScene, length: buildScript.length };

/** An agent using one of the served skills to review and fix motion. */
export const skillsDemo = { Scene: SkillsScene, length: skillScript.length };
