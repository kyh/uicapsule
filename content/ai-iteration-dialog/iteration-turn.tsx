"use client";

import { useState } from "react";
import type { ComponentProps, ReactNode } from "react";
import { Button } from "@base-ui/react/button";
import { Collapsible } from "@base-ui/react/collapsible";
import { Brain, ChevronDown, CircleCheck, CircleDashed, Hourglass, Sparkles } from "lucide-react";
import { motion } from "motion/react";
import { cn } from "cn";

import type { Iteration } from "./thread-state";

const ENTER = { bounce: 0.15, type: "spring", visualDuration: 0.4 } as const;

interface TurnProps {
  avatar: ReactNode;
  live?: boolean;
  meta: ReactNode;
  name: string;
}

const Turn = ({
  avatar,
  children,
  className,
  live = false,
  meta,
  name,
  ...props
}: TurnProps &
  Omit<ComponentProps<typeof motion.div>, keyof TurnProps> & { children: ReactNode }) => (
  <motion.div
    data-slot="iteration-turn"
    initial={{ opacity: 0, y: 14 }}
    animate={{ opacity: 1, y: 0 }}
    transition={ENTER}
    className={cn("flex gap-3 @lg:gap-4", className)}
    {...props}
  >
    <div
      aria-hidden
      className={cn(
        "relative grid size-8 shrink-0 place-items-center rounded-full border border-zinc-800 bg-zinc-900 text-zinc-400 transition-[background-color,color,box-shadow] duration-500",
        live && "border-zinc-700 bg-white text-black shadow-[0_0_15px_rgba(255,255,255,0.15)]",
      )}
    >
      {avatar}
      {live && (
        <span className="absolute inset-0 rounded-full border border-white opacity-20 motion-safe:animate-ping" />
      )}
    </div>
    <div className="min-w-0 flex-1 pt-1.5">
      <div className="flex h-4 items-center gap-2">
        <span className={cn("text-xs font-medium text-zinc-300", live && "text-white")}>
          {name}
        </span>
        <span className="text-[10px] text-zinc-500">{meta}</span>
      </div>
      {children}
    </div>
  </motion.div>
);

const Portrait = () => (
  <svg viewBox="0 0 32 32" className="size-full rounded-full opacity-85">
    <path d="M7 27C5 13 9 5 16 5s11 8 9 22Z" fill="#7a3f2b" />
    <path d="M6 32c1-6 5-8 10-8s9 2 10 8Z" fill="#3f6f86" />
    <path d="M13.5 20h5v5.5a2.5 2.5 0 0 1-5 0Z" fill="#d79a78" />
    <ellipse cx="16" cy="15.5" rx="5.4" ry="6.6" fill="#ecb893" />
    <path
      d="M10.3 15c0-6 3-7.6 6.2-7.6 3 0 5.3 2 5.2 7.6-2.4-1-4-2.6-4.8-4.6-1.2 2.4-3.4 4-6.6 4.6Z"
      fill="#8f4a31"
    />
    <path d="M13.6 16.2h.9m3.2 0h.9" stroke="#3b2018" strokeWidth="1.2" strokeLinecap="round" />
    <path d="M14.4 19c1 .8 2.2.8 3.2 0" stroke="#a4553c" strokeLinecap="round" fill="none" />
  </svg>
);

const Dots = () => (
  <span className="flex gap-1">
    {[0, 150, 300].map((delay) => (
      <span
        key={delay}
        className="size-1 rounded-full bg-zinc-500 motion-safe:animate-bounce"
        style={{ animationDelay: `${delay}ms` }}
      />
    ))}
  </span>
);

const withCode = (text: string) =>
  text.split("`").map((part, index) =>
    index % 2 === 0 ? (
      <span key={index}>{part}</span>
    ) : (
      <code key={index} className="rounded bg-zinc-800 px-1 py-px text-zinc-300">
        {part}
      </code>
    ),
  );

const StepIcon = ({ state }: { state: "active" | "done" | "waiting" }) => {
  if (state === "done") {
    return <CircleCheck className="size-3 text-emerald-500" />;
  }

  return state === "active" ? (
    <CircleDashed className="size-3 text-zinc-400 motion-safe:animate-[spin_3s_linear_infinite]" />
  ) : (
    <Hourglass className="size-3 text-zinc-600" />
  );
};

const stepState = (index: number, done: number) => {
  if (index < done) {
    return "done";
  }

  return index === done ? "active" : "waiting";
};

const planTitle = ({ phase, steps }: Iteration, basedOn: string) => {
  if (phase !== "planning") {
    return `Planned ${steps.length} ${steps.length === 1 ? "step" : "steps"}`;
  }

  return steps.length === 0 ? `Reading ${basedOn}` : "Planning the changes";
};

interface PlanProps {
  accent: string;
  basedOn: string;
  iteration: Iteration;
}

const Plan = ({ accent, basedOn, iteration }: PlanProps) => {
  const planning = iteration.phase === "planning";
  const [open, setOpen] = useState(false);

  return (
    <Collapsible.Root
      open={planning || open}
      onOpenChange={setOpen}
      disabled={planning}
      className="relative mt-2.5 max-w-[488px] overflow-hidden rounded-lg border border-zinc-800/70 bg-zinc-900/40"
    >
      {planning && (
        <span
          aria-hidden
          className="absolute -top-10 -left-10 size-32 rounded-full opacity-10 blur-2xl motion-safe:animate-pulse"
          style={{ backgroundColor: accent }}
        />
      )}
      <Collapsible.Trigger className="group relative flex h-8 w-full cursor-pointer items-center gap-2 rounded-lg px-3 text-xs font-medium text-zinc-400 outline-0 transition-colors -outline-offset-2 hover:text-zinc-200 focus-visible:outline-2 focus-visible:outline-zinc-300 data-disabled:cursor-default">
        {planning ? (
          <Brain className="size-3.5 motion-safe:animate-pulse" style={{ color: accent }} />
        ) : (
          <CircleCheck className="size-3.5 text-emerald-500" />
        )}
        <span
          className="transition-colors"
          style={planning ? { color: `color-mix(in oklab, ${accent} 65%, white)` } : undefined}
        >
          {planTitle(iteration, basedOn)}
        </span>
        <ChevronDown className="ml-auto size-3 text-zinc-500 transition-transform group-data-panel-open:rotate-180" />
      </Collapsible.Trigger>
      <Collapsible.Panel className="relative h-(--collapsible-panel-height) overflow-hidden transition-[height,opacity] duration-300 ease-out data-ending-style:h-0 data-ending-style:opacity-0 data-starting-style:h-0 data-starting-style:opacity-0 motion-reduce:transition-none">
        <ul className="mx-3 mb-3 ml-[18px] space-y-1.5 border-l-2 border-zinc-800/80 pl-3">
          {iteration.steps.map((step, index) => {
            const state = stepState(index, iteration.stepsDone);

            return (
              <li
                key={step}
                className={cn(
                  "flex items-center gap-2 text-[11px] text-zinc-400 transition-opacity duration-300",
                  state === "waiting" && "opacity-55",
                )}
              >
                <span className="shrink-0">
                  <StepIcon state={state} />
                </span>
                <span>{withCode(step)}</span>
              </li>
            );
          })}
        </ul>
      </Collapsible.Panel>
    </Collapsible.Root>
  );
};

const Reply = ({ iteration }: { iteration: Iteration }) => {
  const streaming = iteration.phase === "building";

  const words =
    iteration.phase === "stopped"
      ? iteration.words.slice(0, iteration.wordsShown)
      : iteration.words;

  return (
    <p
      className={cn(
        "mt-2.5 text-sm leading-relaxed transition-colors duration-500",
        streaming ? "text-zinc-200" : "text-zinc-400",
        (iteration.phase === "stopped" || iteration.phase === "failed") && "max-w-[492px]",
      )}
    >
      {words.map((word, index) => (
        <span
          key={index}
          className={cn(
            "relative transition-opacity duration-300",
            index >= iteration.wordsShown && "opacity-0",
          )}
        >
          {word}{" "}
          {streaming && index === iteration.wordsShown - 1 && (
            <span
              aria-hidden
              className="absolute bottom-0.5 left-full h-3.5 w-1.5 bg-white motion-safe:animate-[pulse_1s_steps(2,jump-none)_infinite]"
            />
          )}
        </span>
      ))}
    </p>
  );
};

interface IterationTurnProps {
  accent: string;
  /** `null` when the round produced nothing. */
  artifact: ReactNode;
  assistantAvatar?: ReactNode;
  assistantName?: string;
  basedOn: string;
  iteration: Iteration;
  onRetry: () => void;
  userAvatar?: ReactNode;
  userName?: string;
}

/** One round of the thread: the prompt, then the plan, the reply and its artifact. */
export const IterationTurn = ({
  accent,
  artifact,
  assistantAvatar,
  assistantName = "Mockup AI",
  basedOn,
  iteration,
  onRetry,
  userAvatar,
  userName = "You",
}: IterationTurnProps) => {
  const { attachments, phase, prompt, repliedAt, sentAt, steps, words } = iteration;
  const live = phase === "planning" || phase === "building";

  return (
    <>
      <Turn avatar={userAvatar ?? <Portrait />} meta={sentAt} name={userName}>
        <p className="mt-1.5 text-sm leading-relaxed break-words whitespace-pre-line text-zinc-200">
          {prompt}
        </p>
        {attachments.length > 0 && (
          <p className="mt-1 truncate font-mono text-[10px] text-zinc-500">
            {attachments.join(", ")}
          </p>
        )}
      </Turn>
      <Turn
        avatar={assistantAvatar ?? <Sparkles className="size-4 fill-current" />}
        live={live}
        meta={live ? <Dots /> : repliedAt}
        name={assistantName}
        transition={{ ...ENTER, delay: iteration.id === "opening" ? 0 : 0.18 }}
      >
        {(steps.length > 0 || phase === "planning") && (
          <Plan accent={accent} basedOn={basedOn} iteration={iteration} />
        )}
        {words.length > 0 && <Reply iteration={iteration} />}
        {artifact !== null && <div className="mt-3">{artifact}</div>}
        {(phase === "failed" || phase === "stopped") && (
          <p className="mt-2 flex items-center gap-2 text-xs text-zinc-500">
            {phase === "stopped" ? "Stopped before the new version was saved." : null}
            <Button
              onClick={onRetry}
              className="cursor-pointer rounded text-zinc-300 underline decoration-zinc-600 underline-offset-2 outline-0 hover:decoration-zinc-300 focus-visible:outline-2 focus-visible:outline-zinc-300"
            >
              Try again
            </Button>
          </p>
        )}
      </Turn>
    </>
  );
};
