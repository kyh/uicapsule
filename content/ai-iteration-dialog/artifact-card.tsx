"use client";

import type { ComponentProps } from "react";
import { motion, useReducedMotion, useTransform } from "motion/react";
import type { MotionValue } from "motion/react";
import { Toggle } from "@base-ui/react/toggle";
import { Code } from "lucide-react";
import { useState } from "react";
import { cn } from "cn";

import { WireframeView, useWireframeLook } from "./wireframe-view";
import type { WireframeTimeline } from "./wireframe-view";
import type { Wireframe } from "./wireframe";

const toTag = (kind: string) => `${kind.charAt(0).toUpperCase()}${kind.slice(1)}`;

const toSource = ({ blocks }: Wireframe) =>
  blocks.map(({ h, id, kind, w, x, y }) => ({
    id,
    line: `<${toTag(kind)} x={${x}} y={${y}} w={${w}} h={${h}} />`,
  }));

const Percent = ({ progress }: { progress: MotionValue<number> }) => {
  const label = useTransform(progress, (value) => `${Math.round(value * 100)}% complete`);

  return <motion.span className="tabular-nums">{label}</motion.span>;
};

interface ArtifactCardProps extends WireframeTimeline {
  accent?: string;
  /** The version the card currently shows, used for its file name and source. */
  current: Wireframe;
  versionLabel: string;
}

/** A window that draws one wireframe, or morphs along a timeline of them. */
export const ArtifactCard = ({
  accent = "#60a5fa",
  build,
  className,
  current,
  head,
  progress,
  versionLabel,
  versions,
  ...props
}: ArtifactCardProps & Omit<ComponentProps<"div">, keyof ArtifactCardProps>) => {
  const reduced = useReducedMotion() ?? false;
  const [source, setSource] = useState(false);
  const look = useWireframeLook({ build, head, progress, versions });

  const radius = useTransform(look, ({ shadow }) => 12 * (1 - shadow));

  const boxShadow = useTransform(look, ({ shadow }) => {
    const ring = 1 + shadow;
    const offset = 5 * shadow;

    return `0 0 0 ${ring}px #3f3f46, ${offset}px ${offset}px 0 ${ring}px #27272a`;
  });

  const scanY = useTransform(progress, (value) => `${value * 100}%`);
  const scanOpacity = useTransform(progress, [0, 0.08, 0.9, 1], [0, 1, 1, 0]);

  return (
    <div
      data-slot="artifact-card"
      className={cn("w-full max-w-[492px] p-0.5", className)}
      {...props}
    >
      <motion.div
        className="relative overflow-hidden bg-zinc-950"
        style={{ borderRadius: radius, boxShadow }}
      >
        <div className="flex h-8 items-center justify-between gap-3 border-b border-zinc-800 bg-zinc-900 px-3 font-mono text-[10px]">
          {build ? (
            <>
              <span className="tracking-widest text-zinc-400 uppercase">Building layout</span>
              <span className="text-zinc-400">
                <Percent progress={progress} />
              </span>
            </>
          ) : (
            <>
              <span aria-hidden className="flex w-16 gap-1.5">
                <span className="size-2.5 rounded-full bg-zinc-700" />
                <span className="size-2.5 rounded-full bg-zinc-700" />
                <span className="size-2.5 rounded-full bg-zinc-700" />
              </span>
              <span className="truncate text-zinc-400">{current.file}</span>
              <span className="flex w-16 items-center justify-end gap-2 text-zinc-500">
                {versionLabel}
                <Toggle
                  aria-label="Show source"
                  pressed={source}
                  onPressedChange={setSource}
                  className="relative grid size-5 place-items-center rounded text-zinc-500 outline-0 transition-colors after:absolute after:-inset-2 hover:text-zinc-200 focus-visible:outline-2 focus-visible:outline-zinc-300 data-pressed:bg-zinc-800 data-pressed:text-zinc-200"
                >
                  <Code className="size-3" />
                </Toggle>
              </span>
            </>
          )}
        </div>
        <WireframeView
          accent={accent}
          build={build}
          head={head}
          label={`Wireframe of ${build ? build.to.file : current.file}`}
          look={look}
          progress={progress}
          reduced={reduced}
          versions={versions}
        />
        {source && !build && (
          <ol className="absolute inset-x-0 top-8 bottom-0 overflow-auto bg-zinc-950 p-3 font-mono text-[10px] leading-[1.7] text-zinc-400 [counter-reset:line]">
            {toSource(current).map(({ id, line }) => (
              <li
                key={id}
                className="whitespace-pre before:mr-3 before:inline-block before:w-3 before:text-right before:text-zinc-600 before:content-[counter(line)] before:[counter-increment:line]"
              >
                {line}
              </li>
            ))}
          </ol>
        )}
        {build && !reduced && (
          <motion.div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 top-8 bottom-0"
            style={{ opacity: scanOpacity, y: scanY }}
          >
            <div
              className="absolute inset-x-0 bottom-full h-14 border-b opacity-60"
              style={{
                backgroundImage: `linear-gradient(to top, color-mix(in oklab, ${accent} 22%, transparent), transparent)`,
                borderColor: accent,
              }}
            />
          </motion.div>
        )}
      </motion.div>
    </div>
  );
};
