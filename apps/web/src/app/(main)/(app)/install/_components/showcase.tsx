"use client";

import { useReducer } from "react";
import { motion } from "motion/react";
import { ButtonPrimitive } from "@repo/ui/components/button";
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
    <div className="grid items-center gap-6 lg:grid-cols-[minmax(0,1fr)_18rem] lg:gap-12">
      <div ref={outerRef}>
        <Scene
          key={state.run}
          playing={playing}
          onLoop={() => {
            dispatch({ count: features.length, type: "finished" });
          }}
        />
      </div>
      <div className="flex flex-col">
        {features.map((feature, index) => {
          const current = index === state.active;

          return (
            <ButtonPrimitive
              key={feature.title}
              aria-pressed={current}
              className="group focus-visible:ring-ring/50 relative flex flex-col border-l py-3 pl-5 text-left outline-none focus-visible:ring-3"
              onClick={() => {
                dispatch({ index, type: "picked" });
              }}
            >
              {current ? (
                <motion.span
                  key={playing ? `${state.run}-${state.lap}` : "still"}
                  className="bg-foreground absolute inset-y-0 -left-px w-px origin-top"
                  initial={{ scaleY: playing ? 0 : 1 }}
                  animate={{ scaleY: 1 }}
                  transition={{ duration: playing ? length / 1000 : 0, ease: "linear" }}
                />
              ) : null}
              <span
                className={cn(
                  "font-medium transition-colors",
                  current ? "text-foreground" : "text-muted-foreground group-hover:text-foreground",
                )}
              >
                {feature.title}
              </span>
              <span
                aria-hidden={!current}
                className={cn(
                  "grid transition-[grid-template-rows,opacity] duration-300 ease-out-quint",
                  current ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
                )}
              >
                <span className="flex min-h-0 flex-col gap-3 overflow-hidden">
                  <span className="text-muted-foreground pt-2 text-sm leading-relaxed text-pretty">
                    {feature.text}
                  </span>
                  <span className="flex flex-wrap gap-1.5 pb-1">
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
                </span>
              </span>
            </ButtonPrimitive>
          );
        })}
      </div>
    </div>
  );
};
