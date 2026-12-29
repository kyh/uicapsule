"use client";

import { useEffect, useEffectEvent } from "react";
import { activeTurn, showsActivity } from "eve/events";
import { useEveAgent } from "eve/react";
import type { EveMessage } from "eve/react";
import { cn } from "cn";

interface Step {
  failed?: boolean;
  id: string;
  kind: "reasoning" | "text" | "tool";
  live: boolean;
  text: string;
}

const LIVE_CALL = new Set(["streaming", "requested", "approval", "running", "blocked"]);
const FAILED_CALL = new Set(["failed", "rejected", "cancelled"]);

const stepsOf = (messages: readonly EveMessage[]) =>
  messages
    .filter((message) => message.role === "assistant")
    .flatMap((message) =>
      message.parts.flatMap((part, index) => {
        const id = `${message.id}:${index}`;

        if (part.type === "text" || part.type === "reasoning") {
          const text = part.text.trim();

          return text === ""
            ? []
            : [{ id, kind: part.type, live: part.state === "streaming", text }];
        }

        if (part.type === "tool" && showsActivity(part)) {
          const step: Step = {
            failed: FAILED_CALL.has(part.state),
            id: part.callId,
            kind: "tool",
            live: LIVE_CALL.has(part.state),
            text: part.label,
          };

          return [step];
        }

        const none: Step[] = [];

        return none;
      }),
    );

const doing = (last: Step | undefined, resuming: boolean) => {
  if (last === undefined) {
    return resuming ? "Catching up" : "Starting";
  }

  if (last.kind === "tool" && last.live) {
    return last.text;
  }

  if (last.kind === "reasoning" && last.live) {
    return "Thinking";
  }

  return "Building";
};

const markOf = (step: Step) => {
  if (step.live) {
    return "›";
  }

  return step.failed === true ? "✕" : "✓";
};

const RING = [0, 1, 2, 7, -1, 3, 6, 5, 4];

const DotGrid = () => (
  <span aria-hidden className="agent-steps-grid text-foreground shrink-0">
    {RING.map((order, cell) => (
      <span
        key={cell}
        style={
          order < 0
            ? { animation: "none", opacity: 0.25 }
            : { animationDelay: `${order * 0.15 - 1.2}s` }
        }
      />
    ))}
  </span>
);

/**
 * The UICapsule agent building a reference, streamed inline: a heading that names what it is doing
 * now, under a sweep of light, and its last few steps settling in below, older ones fading out at
 * the top. The stream is eve's stored session, read through the reference's own route: a reload
 * or a dropped connection replays it from the start and follows the turn while it runs. `live`
 * is false for a finished build's steps, shown in full.
 */
export const AgentSteps = ({
  className,
  live = true,
  onFinish,
  referenceId,
  sessionId,
}: {
  className?: string;
  live?: boolean;
  onFinish?: () => Promise<void>;
  referenceId: string;
  sessionId: string;
}) => {
  const agent = useEveAgent({
    baseUrl: `/api/references/${referenceId}/agent`,
    followWhile: (view) => activeTurn(view) !== undefined,
    initialSession: { sessionId, streamIndex: 0 },
    resume: true,
  });

  const steps = stepsOf(agent.messages);
  const last = steps.at(-1);
  const running = live && (agent.status !== "idle" || activeTurn(agent.view) !== undefined);

  const ended =
    live &&
    agent.messages.length > 0 &&
    agent.status === "idle" &&
    activeTurn(agent.view) === undefined;

  const finish = useEffectEvent(async () => {
    try {
      await onFinish?.();
    } catch (error) {
      console.error("Could not finish the run:", error);
    }
  });

  useEffect(() => {
    if (ended) {
      void finish();
    }
  }, [ended]);

  return (
    <div data-slot="agent-steps" className={cn("flex flex-col gap-2", className)}>
      <p className={running ? "flex items-center gap-2 text-sm" : "sr-only"} aria-live="polite">
        {running ? (
          <>
            <DotGrid />
            <span className="agent-steps-shimmer min-w-0 truncate font-medium">
              {doing(last, agent.status === "resuming")}
            </span>
          </>
        ) : null}
      </p>
      {steps.length === 0 ? null : (
        <ol
          className={cn(
            "flex flex-col gap-1.5 text-sm",
            running &&
              "max-h-36 justify-end overflow-hidden mask-[linear-gradient(to_bottom,transparent,black_45%)]",
          )}
        >
          {steps.map((step) => (
            <li
              key={step.id}
              className={cn(
                "agent-step-in text-pretty break-words",
                step.kind === "text" ? "text-foreground/80" : "text-muted-foreground",
                step.kind === "reasoning" && "line-clamp-3",
                step.kind === "tool" && "flex gap-2 text-xs leading-5",
              )}
            >
              {step.kind === "tool" ? (
                <>
                  <span aria-hidden className="text-muted-foreground/60 select-none">
                    {markOf(step)}
                  </span>
                  <span className="min-w-0">{step.text}</span>
                </>
              ) : (
                step.text
              )}
            </li>
          ))}
        </ol>
      )}
      {agent.error ? (
        <p className="text-destructive text-xs">The stream stopped: {agent.error.message}</p>
      ) : null}
    </div>
  );
};
