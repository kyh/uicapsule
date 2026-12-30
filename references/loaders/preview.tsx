"use client";

import type { CSSProperties, ReactNode } from "react";
import { CheckIcon, FileVideoIcon, SearchIcon, SparklesIcon } from "lucide-react";
import { cn } from "cn";

import { Loader, loaderFamilies } from "./loader";
import type { LoaderFamilyId } from "./loader";

const titleCase = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);

export const controls = {
  view: {
    default: "scenarios",
    options: [
      { label: "In use", value: "scenarios" },
      { label: "All loaders", value: "grid" },
    ],
    type: "select",
  },
  loader: {
    default: "globe:think",
    label: "Loader",
    options: loaderFamilies.flatMap((family) =>
      family.animations.map((state) => ({
        label: `${family.name} ${titleCase(state.id)}`,
        value: `${family.id}:${state.id}`,
      })),
    ),
    type: "select",
  },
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
    label: "Families",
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
  view: "scenarios" | "grid";
  loader: string;
  theme: "light" | "dark";
  filter: "all" | "2.5D" | "2D";
  speed: number;
  paused: boolean;
  glow: number;
  rainbow: boolean;
}

type ThemeVars = CSSProperties & Record<`--${string}`, string>;

const THEMES = {
  dark: {
    "--background": "#09090b",
    "--border": "#27272a",
    "--card": "#111113",
    "--foreground": "#fafafa",
    "--muted": "#1c1c1f",
    "--muted-foreground": "#a1a1aa",
    "--primary": "#fafafa",
    "--primary-foreground": "#18181b",
  },
  light: {
    "--background": "#f4f4f5",
    "--border": "#e4e4e7",
    "--card": "#ffffff",
    "--foreground": "#09090b",
    "--muted": "#f4f4f5",
    "--muted-foreground": "#71717a",
    "--primary": "#18181b",
    "--primary-foreground": "#fafafa",
  },
} satisfies Record<PreviewProps["theme"], ThemeVars>;

const parseLoader = (value: string) => {
  const [familyPart = "", animation = ""] = value.split(":");
  const match = loaderFamilies.find((entry) => entry.id === familyPart);
  const family: LoaderFamilyId = match?.id ?? "globe";
  const state = match?.animations.find((entry) => entry.id === animation);

  return { animation: state?.id ?? "think", caption: state?.caption ?? "Thinking", family };
};

const Panel = ({ children, className }: { children: ReactNode; className?: string }) => (
  <div
    className={cn(
      "mb-4 break-inside-avoid rounded-xl border border-(--border) bg-(--card) p-5",
      className,
    )}
  >
    {children}
  </div>
);

const STEPS = [
  { label: "Read the changelog", status: "done" },
  { label: "Bump the version", status: "done" },
  { label: "Run the test suite", status: "active" },
  { label: "Publish to npm", status: "waiting" },
] as const;

const button =
  "inline-flex h-9 items-center justify-center gap-2 rounded-md px-4 text-sm font-medium whitespace-nowrap";

const SHIMMER_CSS = `.loader-shimmer { background: linear-gradient(90deg, var(--muted-foreground) 35%, var(--foreground) 50%, var(--muted-foreground) 65%) 0 0 / 300% 100%; -webkit-background-clip: text; background-clip: text; color: transparent; animation: loader-shimmer 2.2s linear infinite; } @keyframes loader-shimmer { from { background-position: 100% 0; } to { background-position: 0 0; } } @media (prefers-reduced-motion: reduce) { .loader-shimmer { animation: none; color: var(--muted-foreground); } }`;

const Preview = ({
  view = controls.view.default,
  loader = controls.loader.default,
  theme = controls.theme.default,
  filter = controls.filter.default,
  speed = controls.speed.default,
  paused = controls.paused.default,
  glow = controls.glow.default,
  rainbow = controls.rainbow.default,
}: Partial<PreviewProps>) => {
  const { animation, caption, family } = parseLoader(loader);
  const motion = { glow, paused, rainbow, speed };
  const pick = { animation, family, ...motion };
  const themeStyle: ThemeVars = THEMES[theme];

  if (view === "grid") {
    return (
      <main
        className="flex min-h-dvh w-full flex-col gap-3 bg-(--background) py-6 text-(--foreground)"
        style={themeStyle}
      >
        {loaderFamilies
          .filter((entry) => filter === "all" || entry.dimension === filter)
          .map((entry) => (
            <section
              key={entry.id}
              aria-label={entry.name}
              className="flex snap-x snap-mandatory scroll-px-6 gap-3 overflow-x-auto px-6 pb-1"
              style={{ scrollbarColor: "var(--border) transparent", scrollbarWidth: "thin" }}
            >
              {entry.animations.map((state) => (
                <div
                  key={state.id}
                  className="grid size-[180px] shrink-0 snap-start place-items-center rounded-2xl border border-(--border) bg-(--card)"
                >
                  <Loader
                    family={entry.id}
                    animation={state.id}
                    aria-label={`${entry.name} ${state.caption}`}
                    className="size-28"
                    {...motion}
                  />
                </div>
              ))}
            </section>
          ))}
      </main>
    );
  }

  return (
    <main
      className="min-h-dvh w-full bg-(--background) px-6 py-8 text-(--foreground)"
      style={themeStyle}
    >
      <div className="mx-auto max-w-4xl columns-1 gap-4 md:columns-2">
        <Panel className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled
            className={cn(button, "bg-(--primary) text-(--primary-foreground)")}
          >
            <Loader data-icon="inline-start" {...pick} />
            Generating
          </button>
          <button type="button" disabled className={cn(button, "border border-(--border)")}>
            <Loader data-icon="inline-start" {...pick} />
            Saving
          </button>
          <button
            type="button"
            disabled
            aria-label="Working"
            className={cn(button, "size-9 border border-(--border) px-0")}
          >
            <Loader {...pick} />
          </button>
        </Panel>

        <Panel className="flex flex-col gap-4">
          <div className="ml-auto max-w-[80%] rounded-2xl bg-(--muted) px-4 py-2 text-sm">
            Refactor the auth hook to use the new session API
          </div>
          <div className="flex items-start gap-3">
            <span className="grid size-7 shrink-0 place-items-center rounded-full border border-(--border)">
              <SparklesIcon className="size-3.5" />
            </span>
            <span className="flex items-center gap-2 pt-1 text-sm">
              <Loader {...pick} />
              <span className="loader-shimmer">{caption}…</span>
            </span>
          </div>
        </Panel>

        <Panel className="flex flex-col gap-2">
          <label
            htmlFor="loader-search"
            className="flex h-9 items-center gap-2 rounded-md border border-(--border) px-3"
          >
            <SearchIcon className="size-4 text-(--muted-foreground)" />
            <input
              id="loader-search"
              readOnly
              value="date picker"
              className="min-w-0 flex-1 bg-transparent text-sm outline-none"
            />
            <Loader {...pick} />
          </label>
          <p className="text-xs text-(--muted-foreground)">Searching 2,431 components</p>
        </Panel>

        <Panel className="flex flex-col gap-3">
          <p className="text-sm font-medium">Ship v2.4.0</p>
          {STEPS.map((step) => (
            <div
              key={step.label}
              className={cn(
                "flex items-center gap-3 text-sm",
                step.status === "waiting" && "text-(--muted-foreground)",
              )}
            >
              {step.status === "done" && <CheckIcon className="size-4" />}
              {step.status === "active" && <Loader {...pick} />}
              {step.status === "waiting" && (
                <span className="size-4 rounded-full border border-dashed border-(--muted-foreground)" />
              )}
              {step.label}
            </div>
          ))}
        </Panel>

        <Panel className="flex items-center gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-(--muted)">
            <FileVideoIcon className="size-4" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">product-tour.mp4</p>
            <p className="text-xs text-(--muted-foreground)">24.8 MB · uploading</p>
          </div>
          <Loader className="size-6" {...pick} />
        </Panel>

        <Panel className="flex flex-col items-center gap-4 py-12">
          <Loader className="size-24" {...pick} />
          <div className="text-center">
            <p className="text-sm font-medium">Setting up your workspace</p>
            <p className="text-xs text-(--muted-foreground)">This takes a few seconds</p>
          </div>
        </Panel>

        <Panel className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex h-6 items-center gap-1.5 rounded-full border border-(--border) px-2.5 text-xs font-medium">
              <Loader className="size-3" {...pick} />
              Indexing
            </span>
            <span className="inline-flex h-6 items-center gap-1.5 rounded-full bg-(--primary) px-2.5 text-xs font-medium text-(--primary-foreground)">
              <Loader className="size-3" {...pick} />
              Live
            </span>
          </div>
          <p className="text-sm text-(--muted-foreground)">
            Pulling 318 rows from the warehouse <Loader className="size-3.5" {...pick} />
          </p>
        </Panel>

        <Panel className="flex items-center gap-3 shadow-[0_8px_24px_-12px_rgb(0_0_0/0.25)]">
          <Loader className="size-5" {...pick} />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium">Deploying to production</p>
            <p className="text-xs text-(--muted-foreground)">Building · 0:42</p>
          </div>
        </Panel>
      </div>

      <style>{SHIMMER_CSS}</style>
    </main>
  );
};

export default Preview;
