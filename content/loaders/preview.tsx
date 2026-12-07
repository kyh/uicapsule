"use client";

import { Loader, loaderFamilies } from "./loaders";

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
  paused: { default: false, type: "boolean" },
  glow: { default: 0, max: 1, min: 0, step: 0.1, type: "number" },
  rainbow: { default: false, type: "boolean" },
} as const;

interface PreviewProps {
  theme: "light" | "dark";
  filter: "all" | "2.5D" | "2D";
  speed: number;
  paused: boolean;
  glow: number;
  rainbow: boolean;
}

const THEMES = {
  dark: { background: "#0f0f11", border: "#26262a", card: "#151517", ink: "#e4e4e7" },
  light: { background: "#f4f4f5", border: "#e4e4e7", card: "#fafafa", ink: "#27272a" },
} as const;

const Preview = ({
  theme = controls.theme.default,
  filter = controls.filter.default,
  speed = controls.speed.default,
  paused = controls.paused.default,
  glow = controls.glow.default,
  rainbow = controls.rainbow.default,
}: Partial<PreviewProps>) => {
  const palette = THEMES[theme];

  const families = loaderFamilies.filter(
    (family) => filter === "all" || family.dimension === filter,
  );

  return (
    <main
      className="flex min-h-dvh w-full flex-col gap-3 py-6"
      style={{ background: palette.background, color: palette.ink }}
    >
      {families.map((family) => (
        <section
          key={family.id}
          aria-label={family.name}
          className="flex snap-x snap-mandatory scroll-px-6 gap-3 overflow-x-auto px-6 pb-1"
          style={{ scrollbarColor: `${palette.border} transparent`, scrollbarWidth: "thin" }}
        >
          {family.animations.map((state) => (
            <div
              key={state.id}
              className="grid size-[180px] shrink-0 snap-start place-items-center rounded-2xl border"
              style={{ background: palette.card, borderColor: palette.border }}
            >
              <Loader
                family={family.id}
                animation={state.id}
                size={112}
                label={`${family.name} ${state.caption}`}
                glow={glow}
                paused={paused}
                rainbow={rainbow}
                speed={speed}
              />
            </div>
          ))}
        </section>
      ))}
    </main>
  );
};

export default Preview;
