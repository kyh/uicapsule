"use client";

import { useEffect, useReducer, useRef, useState } from "react";
import type { ComponentProps, CSSProperties, RefObject } from "react";
import { Button } from "@base-ui/react/button";
import { ScrollArea } from "@base-ui/react/scroll-area";
import { Tabs } from "@base-ui/react/tabs";
import { cn } from "cn";
import { motion, useMotionValue, useReducedMotion, useTransform } from "motion/react";
import type { MotionValue } from "motion/react";
import { EmberField } from "./ember-field";
import type { Fuel } from "./ember-field";
import { kilnContent } from "./kiln-content";
import type { KilnContent, KilnWork } from "./kiln-content";
import { ArchivePanel, DataBlock, MethodologyPanel } from "./kiln-panels";
import type { Thrower } from "./kiln-panels";
import { palettes } from "./palettes";
import type { KilnPalette } from "./palettes";
import { SignGlyph } from "./sign-glyph";
import type { Point } from "./throwable";
import { TransmitForm, actionClass } from "./transmit-form";
import { useTour } from "./use-tour";

const noop = () => null;

const FONTS =
  "https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,300;0,400;1,400&family=JetBrains+Mono:wght@400&display=swap";

const EMBER_CELSIUS = 420;

export type KilnView = "archive" | "methodology" | "transmit";

const views: readonly { label: string; value: KilnView }[] = [
  { label: "Idx. Archive", value: "archive" },
  { label: "Methodology", value: "methodology" },
  { label: "Transmit", value: "transmit" },
];

interface Hearth {
  cue: { count: number; workId: string } | null;
  fuel: Fuel | null;
  held: { client: string; id: string; mark: string } | null;
  lit: boolean;
  toured: number;
}

type HearthAction =
  | { type: "consumed" }
  | { type: "cued"; works: readonly KilnWork[] }
  | { type: "fed"; held: Hearth["held"]; power: number; x: number; y: number }
  | { type: "lit"; lit: boolean };

const tend = (hearth: Hearth, action: HearthAction) => {
  if (action.type === "consumed") {
    return { ...hearth, held: null };
  }

  if (action.type === "cued") {
    const work = action.works[hearth.toured % Math.max(1, action.works.length)];
    const toured = hearth.toured + 1;

    return work ? { ...hearth, cue: { count: toured, workId: work.id }, toured } : hearth;
  }

  if (action.type === "fed") {
    const { held, power, x, y } = action;

    return { ...hearth, fuel: { power, x, y }, held, lit: true };
  }

  return action.lit
    ? { ...hearth, fuel: { power: 0.7, x: 0.5, y: 0.62 }, held: null, lit: true }
    : { ...hearth, lit: false };
};

const Coordinates = ({ x, y }: { x: MotionValue<number>; y: MotionValue<number> }) => {
  const text = useTransform(() => `TRGT: ${x.get().toFixed(3)}, ${y.get().toFixed(3)}`);

  return (
    <motion.span
      aria-hidden="true"
      className="hidden self-end pb-2 text-[10px] tracking-[0.1em] text-(--kiln-meta) tabular-nums md:block"
    >
      {text}
    </motion.span>
  );
};

const Temperature = ({ celsius }: { celsius: MotionValue<number> }) => {
  const text = useTransform(
    () => `${(Math.round(celsius.get() / 5) * 5).toLocaleString("en-US")} °C`,
  );

  return <motion.span className="tabular-nums">{text}</motion.span>;
};

const readOut = ({ held, lit }: Hearth, studio: string) => {
  if (!lit) {
    return {
      obscuration: "Lifted",
      operative: held ? `Reading ${held.client} in the embers` : "Only the maker's mark is left",
      revelation: held?.client ?? studio,
    };
  }

  return held
    ? { obscuration: "Failing", operative: `Firing ${held.client}`, revelation: held.client }
    : {
        obscuration: "Active",
        operative: "Awaiting a mark",
        revelation: "Pending interaction",
      };
};

const useFlight = (fieldRef: RefObject<HTMLCanvasElement | null>) => ({
  aim: () => {
    const box = fieldRef.current?.getBoundingClientRect();

    return box
      ? { x: box.left + box.width / 2, y: box.top + box.height * (box.width < 700 ? 0.36 : 0.46) }
      : { x: 0, y: 0 };
  },
  toFraction: ({ x, y }: Point) => {
    const box = fieldRef.current?.getBoundingClientRect();

    return box
      ? { x: (x - box.left) / Math.max(1, box.width), y: (y - box.top) / Math.max(1, box.height) }
      : { x: 0.5, y: 0.5 };
  },
});

type FieldProps = Pick<
  ComponentProps<typeof EmberField>,
  "intensity" | "maxPixelRatio" | "rise" | "sparks" | "turbulence" | "wind"
>;

interface EmberBrandingProps extends FieldProps {
  content?: KilnContent;
  /** Panel shown first. */
  defaultView?: KilnView;
  /** Whether the fire starts lit. Banked, it opens on the maker's mark in embers. */
  defaultLit?: boolean;
  /** Seconds a mark holds in a lit fire before it is consumed. */
  hold?: number;
  palette?: KilnPalette;
  studio?: string;
  subtitle?: string;
  /** Feeds and banks the fire by itself until someone touches the page. */
  tour?: boolean;
}

/** A branding studio's page built around a kiln fire: throw a client's mark in, bank it, read the embers. */
export const EmberBranding = ({
  className,
  content = kilnContent,
  defaultLit = true,
  defaultView = "methodology",
  hold = 6,
  intensity,
  maxPixelRatio,
  palette = "ember",
  rise,
  sparks,
  studio = "Kilnmark",
  style,
  subtitle = "The advantage of heat in identity design",
  tour = false,
  turbulence,
  wind,
  ...props
}: EmberBrandingProps & Omit<ComponentProps<"div">, keyof EmberBrandingProps>) => {
  const rootRef = useRef<HTMLDivElement>(null);
  const fieldRef = useRef<HTMLCanvasElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const [layer, setLayer] = useState<HTMLElement | null>(null);
  const [view, setView] = useState<KilnView>(defaultView);

  const [hearth, tendHearth] = useReducer(tend, {
    cue: null,
    fuel: null,
    held: null,
    lit: defaultLit,
    toured: 0,
  });

  const still = useReducedMotion() ?? false;
  const celsius = useMotionValue(defaultLit ? 1140 : EMBER_CELSIUS);
  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);
  const { aim, toFraction } = useFlight(fieldRef);
  const { fuel, held, lit } = hearth;
  const status = readOut(hearth, studio);
  const { bright, core, halo, main } = palettes[palette];

  const theme: CSSProperties & Record<`--${string}`, string> = {
    "--kiln-bright": bright,
    "--kiln-display": "'Cormorant Garamond', Garamond, 'Times New Roman', serif",
    "--kiln-halo": halo,
    "--kiln-main": main,
    "--kiln-mono": "'JetBrains Mono', ui-monospace, 'SF Mono', Menlo, monospace",
  };

  const letters = Math.max(1, studio.length);

  const feed = (mark: NonNullable<Hearth["held"]>, point: Point, power = 0.85) => {
    tendHearth({ held: mark, power, type: "fed", ...toFraction(point) });
  };

  const thrower: Thrower = {
    aim,
    cue: hearth.cue,
    heldId: held?.id ?? null,
    layer,
    onThrow: (work, point) => {
      feed({ client: work.client, id: work.id, mark: work.mark }, point);
    },
  };

  const readingWorks = content.readings.flatMap(({ workId }) =>
    content.works.filter(({ id }) => id === workId),
  );

  useTour(tour && !still, rootRef, (step) => {
    if (step === "bank") {
      tendHearth({ lit: false, type: "lit" });
    } else if (view === "transmit") {
      tendHearth({ lit: true, type: "lit" });
    } else {
      tendHearth({ type: "cued", works: view === "archive" ? content.works : readingWorks });
    }
  });

  useEffect(() => {
    if (!held || !lit) {
      return noop;
    }

    const timer = window.setTimeout(() => {
      tendHearth({ type: "consumed" });
    }, hold * 1000);

    return () => {
      window.clearTimeout(timer);
    };
  }, [held, hold, lit]);

  return (
    <div
      data-slot="ember-branding"
      className={cn(
        "relative isolate min-h-dvh touch-pan-y bg-[#030303] font-(family-name:--kiln-mono) text-(--kiln-main) antialiased [--kiln-line:#222225] [--kiln-meta:#8a8b90]",
        className,
      )}
      {...props}
      ref={rootRef}
      style={{ ...theme, ...style }}
      onPointerMove={(event) => {
        pointerX.set(event.clientX / window.innerWidth);
        pointerY.set(1 - event.clientY / window.innerHeight);
      }}
    >
      <link href={FONTS} precedence="default" rel="stylesheet" />
      <EmberField
        className="sticky inset-auto top-0 -mb-[100dvh] block h-dvh w-full"
        celsius={celsius}
        core={core}
        fuel={fuel}
        halo={halo}
        intensity={intensity}
        lit={lit}
        mark={held?.mark ?? (lit ? null : content.studioMark)}
        maxPixelRatio={maxPixelRatio}
        rise={rise}
        sparks={sparks}
        turbulence={turbulence}
        wind={wind}
        ref={fieldRef}
      />

      <Tabs.Root
        className="relative grid min-h-dvh grid-cols-[40px_minmax(0,1fr)] lg:h-dvh lg:grid-cols-[60px_minmax(0,1fr)_240px]"
        value={view}
        onValueChange={(next: KilnView) => {
          setView(next);
          panelRef.current?.scrollIntoView({
            behavior: still ? "auto" : "smooth",
            block: "start",
          });
        }}
      >
        <aside className="row-span-2 border-r border-(--kiln-line) bg-[#0f0f11] lg:row-span-1">
          <div className="sticky top-0 flex h-dvh max-h-full flex-col items-center justify-between py-10">
            <div className="flex flex-col items-center gap-5">
              <Button
                aria-label={`Fire the ${studio} mark`}
                className="flex size-8 cursor-pointer items-center justify-center rounded-[50%_0_50%_50%] border border-[#6b6c70] font-(family-name:--kiln-display) text-lg text-(--kiln-bright) italic outline-0 transition-[border-color,rotate] duration-600 ease-[cubic-bezier(0.16,1,0.3,1)] hover:rotate-45 hover:border-(--kiln-bright) focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-(--kiln-main)"
                onClick={() => {
                  feed({ client: studio, id: "studio", mark: content.studioMark }, aim());
                }}
              >
                {studio.slice(0, 1)}
              </Button>
              <span className="rotate-180 text-[10px] tracking-[0.2em] text-(--kiln-meta) [writing-mode:vertical-rl]">
                {content.year}
              </span>
              <span aria-hidden="true" className="h-10 w-px bg-(--kiln-line)" />
            </div>
            <span className="max-h-[50dvh] rotate-180 truncate text-[11px] tracking-[0.3em] text-(--kiln-meta) uppercase [writing-mode:vertical-rl]">
              {`${studio} Identity Arch.`}
            </span>
          </div>
        </aside>

        <main className="relative flex select-none min-h-[78svh] flex-col px-5 pt-10 pb-[7svh] lg:min-h-0 lg:px-0 lg:pt-10 lg:pb-[12vh]">
          <header className="flex items-center justify-between border-b border-(--kiln-line) lg:mx-10 xl:ml-[100px]">
            <nav aria-label="Studio">
              <Tabs.List className="relative flex gap-4 sm:gap-8">
                {views.map(({ label, value }) => (
                  <Tabs.Tab
                    key={value}
                    className="-mt-4 cursor-pointer pt-4 pb-2 text-[10px] tracking-[0.12em] text-(--kiln-meta) uppercase outline-0 transition-colors duration-300 hover:text-(--kiln-bright) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--kiln-main) data-active:text-(--kiln-bright) sm:tracking-[0.2em]"
                    value={value}
                  >
                    {label}
                  </Tabs.Tab>
                ))}
                <Tabs.Indicator className="absolute -bottom-px left-0 h-px w-(--active-tab-width) translate-x-(--active-tab-left) bg-(--kiln-bright) transition-[translate,width] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none" />
              </Tabs.List>
            </nav>
            <Coordinates x={pointerX} y={pointerY} />
          </header>

          <div className="@container mt-auto text-center">
            <h1
              className="font-(family-name:--kiln-display) leading-none font-light break-words text-[color-mix(in_oklab,var(--kiln-main),var(--kiln-bright)_45%)] uppercase [text-shadow:0_2px_18px_rgba(3,3,3,0.7)] [--kiln-track:0.2] lg:[--kiln-track:0.55]"
              style={{
                fontSize: `clamp(1.25rem, calc(100cqw / (${letters} * (0.84 + var(--kiln-track)))), 8rem)`,
                letterSpacing: "calc(var(--kiln-track) * 1em)",
                textIndent: "calc(var(--kiln-track) * 1em)",
              }}
            >
              {studio}
            </h1>
            <p className="mt-4 font-(family-name:--kiln-display) text-[13px] leading-relaxed tracking-[0.2em] text-[#c4bbae] uppercase [text-shadow:0_1px_10px_#030303] lg:mt-6 lg:text-sm lg:tracking-[0.4em]">
              {subtitle}
            </p>
          </div>
        </main>

        <aside
          aria-label="Studio console"
          className="col-start-2 border-t border-(--kiln-line) bg-gradient-to-r from-[#030303]/95 to-[#030303]/80 backdrop-blur-sm lg:col-start-3 lg:min-h-0 lg:border-t-0 lg:border-l lg:from-[#030303]/80 lg:to-transparent"
          ref={panelRef}
        >
          <ScrollArea.Root className="h-full">
            <ScrollArea.Viewport className="h-full overscroll-contain outline-0 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-(--kiln-main)">
              <ScrollArea.Content className="flex min-h-full flex-col justify-between gap-10 px-5 py-10 lg:min-h-dvh lg:px-6 lg:[@media(max-height:860px)]:gap-6 lg:[@media(max-height:860px)]:py-7">
                <div className="space-y-10 lg:[@media(max-height:860px)]:space-y-7">
                  <DataBlock label="System status">
                    <dl className="text-xs leading-[1.6] tracking-wider uppercase lg:text-[11px] [&_dd]:inline [&_dt]:inline">
                      {[
                        ["Obscuration", status.obscuration],
                        ["Revelation", status.revelation],
                      ].map(([term, detail]) => (
                        <div key={term}>
                          <dt>{`${term}: `}</dt>
                          <dd>{detail}</dd>
                        </div>
                      ))}
                      <div>
                        <dt>{"Furnace: "}</dt>
                        <dd>
                          <Temperature celsius={celsius} />
                        </dd>
                      </div>
                      <div>
                        <dt>{"Framework: "}</dt>
                        <dd>Peircean triad</dd>
                      </div>
                    </dl>
                  </DataBlock>
                  <Tabs.Panel className="outline-0" value="archive">
                    <ArchivePanel thrower={thrower} works={content.works} />
                  </Tabs.Panel>
                  <Tabs.Panel className="outline-0" value="methodology">
                    <MethodologyPanel
                      method={content.method}
                      readings={content.readings}
                      thrower={thrower}
                      works={content.works}
                    />
                  </Tabs.Panel>
                  <Tabs.Panel className="outline-0" value="transmit">
                    <DataBlock label="Transmit">
                      <TransmitForm
                        reference={content.reference}
                        onTransmit={() => {
                          feed(
                            { client: studio, id: "studio", mark: content.studioMark },
                            aim(),
                            1.1,
                          );
                        }}
                      />
                    </DataBlock>
                  </Tabs.Panel>
                </div>
                <DataBlock label="Operative">
                  <p
                    aria-live="polite"
                    className="mb-3 min-h-[1.6em] text-xs leading-[1.6] tracking-wider text-(--kiln-bright) lg:text-[11px]"
                  >
                    {status.operative}
                  </p>
                  <Button
                    className={actionClass}
                    onClick={() => {
                      tendHearth({ lit: !lit, type: "lit" });
                    }}
                  >
                    {lit ? "Bank the fire" : "Relight"}
                    <SignGlyph
                      className={cn("size-3", lit && "text-(--kiln-halo)")}
                      mark={content.studioMark}
                    />
                  </Button>
                </DataBlock>
              </ScrollArea.Content>
            </ScrollArea.Viewport>
            <ScrollArea.Scrollbar className="m-px hidden w-1 opacity-0 transition-opacity data-hovering:opacity-100 data-scrolling:opacity-100 lg:flex">
              <ScrollArea.Thumb className="w-full bg-[#3a3a3e]" />
            </ScrollArea.Scrollbar>
          </ScrollArea.Root>
        </aside>
      </Tabs.Root>

      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-20 overflow-hidden"
        ref={setLayer}
      />
    </div>
  );
};
