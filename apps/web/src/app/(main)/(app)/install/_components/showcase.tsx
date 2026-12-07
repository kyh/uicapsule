"use client";

import { useReducer } from "react";
import { motion } from "motion/react";
import { cn } from "@repo/ui/lib/utils";

import { useStagePlayback } from "./demo-stage.tsx";
import { agentBuildDemo, skillsDemo } from "./scene-agent.tsx";
import { profileBuildDemo } from "./scene-profile.tsx";
import { saveDemo } from "./scene-save.tsx";
import { searchDemo } from "./scene-search.tsx";
import { initialShowcase, showcaseReducer } from "./showcase-state.ts";

import type { ComponentType } from "react";
import type { GuideFeature, ShowcaseDemo } from "#/lib/agent/site-pages.ts";
import type { SceneProps } from "./scene-parts.tsx";

const scenes = {
  "agent-build": agentBuildDemo,
  "profile-build": profileBuildDemo,
  save: saveDemo,
  search: searchDemo,
  skills: skillsDemo,
} satisfies Record<ShowcaseDemo, { Scene: ComponentType<SceneProps>; length: number }>;

const IDENTIFIER = /^[a-z][a-z0-9_-]*$/u;

const columns = ["sm:grid-cols-1", "sm:grid-cols-1", "sm:grid-cols-2", "sm:grid-cols-3"];

/**
 * The features of an install page, each with its demo: they play in turn while on screen, and
 * picking one keeps it playing.
 */
export const Showcase = ({ features }: { features: GuideFeature[] }) => {
  const [state, dispatch] = useReducer(showcaseReducer, initialShowcase);
  const { outerRef, playing } = useStagePlayback();
  const active = features[state.active] ?? features[0];

  if (active === undefined) {
    return null;
  }

  const { Scene, length } = scenes[active.demo];

  return (
    <div className="flex flex-col gap-4">
      <div ref={outerRef}>
        <Scene
          key={state.run}
          playing={playing}
          onLoop={() => {
            dispatch({ count: features.length, type: "finished" });
          }}
        />
      </div>
      <div className={cn("grid gap-x-6 gap-y-4", columns[features.length] ?? "sm:grid-cols-3")}>
        {features.map((feature, index) => {
          const current = index === state.active;

          return (
            <button
              key={feature.title}
              type="button"
              aria-pressed={current}
              className="group focus-visible:ring-ring/50 flex flex-col gap-2 rounded-sm pb-1 text-left outline-none focus-visible:ring-3"
              onClick={() => {
                dispatch({ index, type: "picked" });
              }}
            >
              <span className="bg-border relative block h-px w-full overflow-hidden">
                {current ? (
                  <motion.span
                    key={playing ? `${state.run}-${state.lap}` : "still"}
                    className="bg-foreground absolute inset-0 origin-left"
                    initial={{ scaleX: playing ? 0 : 1 }}
                    animate={{ scaleX: 1 }}
                    transition={{ duration: playing ? length / 1000 : 0, ease: "linear" }}
                  />
                ) : null}
              </span>
              <span
                className={cn(
                  "pt-1 font-medium transition-colors",
                  current ? "text-foreground" : "text-muted-foreground group-hover:text-foreground",
                )}
              >
                {feature.title}
              </span>
              <span className="text-muted-foreground text-sm leading-relaxed text-pretty">
                {feature.text}
              </span>
              <span className="flex flex-wrap gap-1.5 pt-1">
                {feature.names.map((name) => {
                  const Chip = IDENTIFIER.test(name) ? "code" : "span";

                  return (
                    <Chip
                      key={name}
                      className="bg-muted text-foreground rounded px-1.5 py-0.5 text-xs"
                    >
                      {name}
                    </Chip>
                  );
                })}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
