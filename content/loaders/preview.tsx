"use client";

import { useEffect, useReducer, useRef } from "react";

import { Loader, loaderFamilies } from "./loaders";
import type { LoaderFamilyId } from "./loaders";

export const controls = {
  theme: {
    default: "light",
    options: [
      { label: "Light", value: "light" },
      { label: "Dark", value: "dark" },
    ],
    type: "select",
  },
  filter: {
    default: "all",
    label: "Show",
    options: [
      { label: "All", value: "all" },
      { label: "2.5D", value: "2.5D" },
      { label: "2D", value: "2D" },
    ],
    type: "select",
  },
  speed: { default: 1, max: 2.5, min: 0.25, step: 0.25, type: "number" },
  autoplay: { default: true, label: "Cycle the hero", type: "boolean" },
  paused: { default: false, type: "boolean" },
  glow: { default: 0, max: 1, min: 0, step: 0.1, type: "number" },
  rainbow: { default: false, type: "boolean" },
} as const;

interface PreviewProps {
  theme: "light" | "dark";
  filter: "all" | "2.5D" | "2D";
  speed: number;
  autoplay: boolean;
  paused: boolean;
  glow: number;
  rainbow: boolean;
}

interface HeroState {
  family: LoaderFamilyId;
  index: number;
}

type Filter = PreviewProps["filter"];

type HeroAction =
  | { type: "advance"; filter: Filter }
  | { type: "select"; family: LoaderFamilyId; index: number }
  | { type: "sync"; filter: Filter };

const familiesFor = (filter: Filter) =>
  loaderFamilies.filter((family) => filter === "all" || family.dimension === filter);

const heroReducer = (state: HeroState, action: HeroAction) => {
  switch (action.type) {
    case "select": {
      return { family: action.family, index: action.index };
    }

    case "advance": {
      const families = familiesFor(action.filter);
      const at = families.findIndex((family) => family.id === state.family);
      const current = families[at];

      if (current === undefined) {
        return state;
      }

      if (state.index + 1 < current.animations.length) {
        return { family: state.family, index: state.index + 1 };
      }

      const next = families[(at + 1) % families.length] ?? current;

      return { family: next.id, index: 0 };
    }

    case "sync": {
      const families = familiesFor(action.filter);
      const [first] = families;

      if (first === undefined || families.some((family) => family.id === state.family)) {
        return state;
      }

      return { family: first.id, index: 0 };
    }

    default: {
      return state;
    }
  }
};

const THEMES = {
  dark: {
    background: "#0f0f11",
    border: "#26262a",
    card: "#151517",
    cardHover: "#1b1b1e",
    ink: "#e4e4e7",
    muted: "#8b8b93",
  },
  light: {
    background: "#f4f4f5",
    border: "#e4e4e7",
    card: "#fafafa",
    cardHover: "#ffffff",
    ink: "#27272a",
    muted: "#8a8a93",
  },
} as const;

const FALLBACK_STATE = { caption: "Thinking", id: "think", verb: "thinking" } as const;

const TOTAL = loaderFamilies.reduce((sum, family) => sum + family.animations.length, 0);

const titleCase = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);

const FONT = 'ui-monospace, "SF Mono", "JetBrains Mono", Menlo, monospace';

const Preview = ({
  theme = controls.theme.default,
  filter = controls.filter.default,
  speed = controls.speed.default,
  autoplay = controls.autoplay.default,
  paused = controls.paused.default,
  glow = controls.glow.default,
  rainbow = controls.rainbow.default,
}: Partial<PreviewProps>) => {
  const palette = THEMES[theme];
  const families = familiesFor(filter);
  const shown = families.reduce((sum, family) => sum + family.animations.length, 0);
  const [hero, dispatch] = useReducer(heroReducer, { family: "globe", index: 0 });
  const rowRefs = useRef(new Map<string, HTMLDivElement>());

  useEffect(() => {
    dispatch({ filter, type: "sync" });
  }, [filter]);

  useEffect(() => {
    const id =
      autoplay && !paused
        ? window.setTimeout(
            () => {
              dispatch({ filter, type: "advance" });
            },
            2800 / Math.max(0.5, speed),
          )
        : 0;

    return () => {
      window.clearTimeout(id);
    };
    // oxlint-disable-next-line react/exhaustive-effect-dependencies -- hero restarts the timer after every change
  }, [autoplay, filter, hero, paused, speed]);

  const heroFamily =
    loaderFamilies.find((family) => family.id === hero.family) ?? loaderFamilies[0];

  const heroState = heroFamily.animations[hero.index] ?? FALLBACK_STATE;
  const shared = { glow, paused, rainbow, speed };

  const scrollRow = (id: string, direction: number) => {
    rowRefs.current.get(id)?.scrollBy({ behavior: "smooth", left: direction * 440 });
  };

  return (
    <div
      className="min-h-dvh w-full md:flex"
      style={{ background: palette.background, color: palette.ink, fontFamily: FONT }}
    >
      <aside
        className="flex flex-col gap-6 border-b px-8 pt-8 pb-10 md:sticky md:top-0 md:h-dvh md:w-[380px] md:shrink-0 md:border-r md:border-b-0"
        style={{ borderColor: palette.border }}
      >
        <div className="flex items-center gap-2.5 text-sm">
          <Loader family="globe" animation="think" size={22} label="Loaders" {...shared} />
          <span className="tracking-tight">loaders</span>
          <span className="ml-auto text-xs tabular-nums" style={{ color: palette.muted }}>
            {shown} of {TOTAL}
          </span>
        </div>

        <div className="flex flex-1 flex-col items-center justify-center gap-8">
          <div
            className="grid aspect-square w-full max-w-[280px] place-items-center rounded-3xl border"
            style={{ background: palette.card, borderColor: palette.border }}
          >
            <Loader
              key={heroFamily.id}
              family={heroFamily.id}
              animation={heroState.id}
              size={200}
              label={heroState.caption}
              className="animate-[loader-in_420ms_cubic-bezier(0.22,1,0.36,1)]"
              {...shared}
            />
          </div>

          <div className="w-full text-center">
            <h1 className="text-2xl leading-tight tracking-tight text-balance">
              Loaders for when your interface is{" "}
              <span
                key={heroState.verb}
                className="inline-block animate-[loader-in_420ms_cubic-bezier(0.22,1,0.36,1)]"
              >
                {heroState.verb}.
              </span>
            </h1>
            <p className="mt-3 text-xs" style={{ color: palette.muted }}>
              {heroFamily.name} {titleCase(heroState.id)} · {heroState.caption}
            </p>
          </div>

          <div className="flex flex-wrap justify-center gap-1.5">
            {heroFamily.animations.map((state, index) => (
              <button
                key={state.id}
                type="button"
                aria-label={`${heroFamily.name} ${state.id}`}
                aria-pressed={index === hero.index}
                className="h-1.5 rounded-full transition-[width,opacity] duration-300"
                style={{
                  background: palette.ink,
                  opacity: index === hero.index ? 0.9 : 0.2,
                  width: index === hero.index ? 18 : 6,
                }}
                onClick={() => {
                  dispatch({ family: heroFamily.id, index, type: "select" });
                }}
              />
            ))}
          </div>
        </div>

        <p className="text-[11px] leading-relaxed" style={{ color: palette.muted }}>
          One component. Pick a family, set its animation, and changing it blends straight into the
          next state.
        </p>
      </aside>

      <section className="min-w-0 flex-1 px-6 pt-8 pb-24 md:px-10">
        {families.map((family) => (
          <div key={family.id} className="mb-10">
            <div className="mb-3 flex items-center gap-3">
              <h2 className="text-sm tracking-tight">{family.name}</h2>
              <span
                className="rounded-full border px-2 py-0.5 text-[10px]"
                style={{ borderColor: palette.border, color: palette.muted }}
              >
                {family.dimension}
              </span>
              <span className="hidden text-xs sm:inline" style={{ color: palette.muted }}>
                {family.description} · {family.animations.length}
              </span>
              <div className="ml-auto flex gap-1.5">
                {[-1, 1].map((direction) => (
                  <button
                    key={direction}
                    type="button"
                    aria-label={
                      direction < 0 ? `Scroll ${family.name} left` : `Scroll ${family.name} right`
                    }
                    className="grid size-7 place-items-center rounded-lg border text-xs transition-colors active:scale-95"
                    style={{ background: palette.card, borderColor: palette.border }}
                    onClick={() => {
                      scrollRow(family.id, direction);
                    }}
                  >
                    {direction < 0 ? "‹" : "›"}
                  </button>
                ))}
              </div>
            </div>

            <div
              ref={(node) => {
                if (node === null) {
                  rowRefs.current.delete(family.id);
                } else {
                  rowRefs.current.set(family.id, node);
                }
              }}
              className="-mx-1 -my-1 flex snap-x gap-3 overflow-x-auto px-1 py-1 pb-2 [scrollbar-width:none]"
            >
              {family.animations.map((state, index) => {
                const selected = hero.family === family.id && hero.index === index;

                return (
                  <button
                    key={state.id}
                    type="button"
                    aria-pressed={selected}
                    className="group flex w-[200px] shrink-0 snap-start flex-col overflow-hidden rounded-2xl border text-left transition-[transform,box-shadow] duration-200 active:scale-[0.98]"
                    style={{
                      background: palette.card,
                      borderColor: palette.border,
                      boxShadow: selected ? `0 0 0 1.5px ${palette.ink}` : "none",
                    }}
                    onClick={() => {
                      dispatch({ family: family.id, index, type: "select" });
                    }}
                  >
                    <span className="grid h-[150px] place-items-center">
                      <Loader
                        family={family.id}
                        animation={state.id}
                        size={112}
                        label={state.caption}
                        {...shared}
                      />
                    </span>
                    <span
                      className="flex flex-col gap-0.5 border-t px-3 py-2.5"
                      style={{ borderColor: palette.border }}
                    >
                      <span className="text-xs">
                        {family.name} {titleCase(state.id)}
                      </span>
                      <span className="truncate text-[11px]" style={{ color: palette.muted }}>
                        {state.caption}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </section>

      <style>{`@keyframes loader-in { from { opacity: 0; transform: translateY(6px) scale(0.97); filter: blur(3px); } }`}</style>
    </div>
  );
};

export default Preview;
