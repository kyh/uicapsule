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
    <div className="flex flex-col items-center gap-6">
      <div className="flex flex-wrap justify-center gap-2">
        {features.map((feature, index) => {
          const current = index === state.active;

          return (
            <button
              key={feature.title}
              type="button"
              aria-pressed={current}
              className={cn(
                "focus-visible:ring-ring/50 relative overflow-hidden rounded-full px-4 py-2 text-sm font-medium transition-colors outline-none focus-visible:ring-3",
                current
                  ? "bg-foreground text-background"
                  : "bg-muted text-muted-foreground hover:text-foreground",
              )}
              onClick={() => {
                dispatch({ index, type: "picked" });
              }}
            >
              {current && playing ? (
                <motion.span
                  key={`${state.run}-${state.lap}`}
                  className="bg-background/20 absolute inset-0 origin-left"
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: 1 }}
                  transition={{ duration: length / 1000, ease: "linear" }}
                />
              ) : null}
              <span className="relative">{feature.title}</span>
            </button>
          );
        })}
      </div>
      <div ref={outerRef} className="w-full max-w-4xl">
        <Scene
          key={state.run}
          playing={playing}
          onLoop={() => {
            dispatch({ count: features.length, type: "finished" });
          }}
        />
      </div>
      <div className="grid w-full max-w-2xl">
        {features.map((feature, index) => {
          const current = index === state.active;

          return (
            <div
              key={feature.title}
              aria-hidden={!current}
              className={cn(
                "col-start-1 row-start-1 flex flex-col items-center gap-3 text-center transition-opacity duration-300",
                current ? "opacity-100" : "invisible opacity-0",
              )}
            >
              <p className="text-muted-foreground leading-relaxed text-pretty">{feature.text}</p>
              <div className="flex flex-wrap justify-center gap-1.5">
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
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
