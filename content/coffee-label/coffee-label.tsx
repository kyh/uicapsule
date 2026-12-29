"use client";

import { useEffect, useEffectEvent, useReducer, useRef } from "react";
import type { ComponentProps, CSSProperties, MouseEvent, ReactNode, RefObject } from "react";
import { Button } from "@base-ui/react/button";
import { Radio } from "@base-ui/react/radio";
import { RadioGroup } from "@base-ui/react/radio-group";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { cn } from "cn";

import { ORIGINS } from "./origins";
import type { Blot, Origin } from "./origins";
import { SHEET, createWash } from "./wash";
import type { Drop, Wash, WashSettings } from "./wash";

const FONTS =
  "https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,500;0,600;1,500&family=Eczar:wght@600&family=Gotu&display=swap";

const GARAMOND = "font-['Cormorant_Garamond',Garamond,Georgia,serif]";
const GOTU = "font-['Gotu','Noto_Sans_Devanagari',sans-serif]";
const RESUME_DELAY = 6000;
const CENTER: Drop = { x: 190, y: 250 };

const DEFAULT_DURATION = 2.6;

const TOUR_DROPS: readonly Drop[] = [
  { x: 178, y: 150 },
  { x: 256, y: 330 },
  { x: 120, y: 260 },
];

const noop = () => null;

interface PaintedSheetProps {
  blots: readonly Blot[];
  drop: Drop;
  still: boolean;
  settings: WashSettings;
}

const PaintedSheet = ({ blots, drop, still, settings }: PaintedSheetProps) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const washRef = useRef<Wash>(null);
  const { duration, grain, paper, pigment, roughness, seed } = settings;

  const paintNow = useEffectEvent((wash: Wash) => {
    wash.configure(settings);
    wash.paint(blots);
  });

  const paintNext = useEffectEvent((next: readonly Blot[]) => {
    if (still) {
      washRef.current?.paint(next);
    } else {
      washRef.current?.bleed(next, drop);
    }
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    const wash = canvas ? createWash(canvas) : null;

    if (!canvas || !wash) {
      return noop;
    }

    washRef.current = wash;
    paintNow(wash);

    const observer = new ResizeObserver(([entry]) => {
      if (entry) {
        wash.resize(entry.contentRect.width, entry.contentRect.height);
      }
    });

    observer.observe(canvas);

    return () => {
      observer.disconnect();
      wash.dispose();
      washRef.current = null;
    };
  }, []);

  useEffect(() => {
    washRef.current?.configure({ duration, grain, paper, pigment, roughness, seed });
  }, [duration, grain, paper, pigment, roughness, seed]);

  useEffect(() => {
    paintNext(blots);
  }, [blots]);

  return <canvas ref={canvasRef} className="absolute inset-0 size-full" aria-hidden />;
};

interface InkSwapProps {
  swapKey: string;
  still: boolean;
  duration: number;
  delay?: number;
  children: ReactNode;
}

const InkSwap = ({ swapKey, still, duration, delay = 0, children }: InkSwapProps) => (
  <span className="grid justify-items-center">
    <AnimatePresence initial={false}>
      <motion.span
        key={swapKey}
        className="col-start-1 row-start-1 whitespace-nowrap"
        initial={{ filter: still ? "blur(0px)" : "blur(7px)", opacity: 0 }}
        animate={{ filter: "blur(0px)", opacity: 1 }}
        exit={{
          filter: still ? "blur(0px)" : "blur(7px)",
          opacity: 0,
          transition: { delay: delay * 0.4, duration: duration * 0.2, ease: "easeIn" },
        }}
        transition={{ delay: delay + duration * 0.14, duration: duration * 0.3, ease: "easeOut" }}
      >
        {children}
      </motion.span>
    </AnimatePresence>
  </span>
);

interface FactProps {
  label: string;
  lines: readonly [string, string];
  swap: Omit<InkSwapProps, "children" | "swapKey">;
}

const Fact = ({ label, lines, swap }: FactProps) => (
  <div className="flex flex-col items-center gap-[0.25em]">
    <dt className={cn("tracking-[0.15em] uppercase", GARAMOND)}>
      <span className="text-[0.72em] font-semibold text-[#6f6b66]">{label}</span>
    </dt>
    <dd className={cn("leading-[1.4]", GOTU)}>
      <span className="block text-[0.8125em]">
        <InkSwap swapKey={lines.join("|")} {...swap}>
          <span className="block text-center">{lines[0]}</span>
          <span className="block text-center">{lines[1]}</span>
        </InkSwap>
      </span>
    </dd>
  </div>
);

interface SheetOptions {
  /** Roaster name, printed above its Hindi line. */
  brand?: string;
  brandHindi?: string;
  paper?: string;
  /** Raggedness of the blot edges; 0 leaves clean outlines. */
  roughness?: number;
  /** Pigment strength multiplier. */
  pigment?: number;
  /** Paper tooth, 0 to 1. */
  grain?: number;
  /** Seed for every blot edge, pool and paper fibre. */
  seed?: number;
  /** Seconds one bleed takes to cross the label. */
  duration?: number;
  showStrokes?: boolean;
}

interface LabelSheetProps extends SheetOptions {
  origin: Origin;
  upcoming: Origin;
  drop: Drop;
  still: boolean;
  onPour: (event: MouseEvent<HTMLElement>) => void;
}

const LabelSheet = ({
  origin,
  upcoming,
  drop,
  still,
  onPour,
  brand = "April Origin",
  brandHindi = "कॉफ़ी रोस्टर्स",
  paper = "#f8f6f1",
  roughness = 1,
  pigment = 1,
  grain = 0.6,
  seed = 4,
  duration = DEFAULT_DURATION,
  showStrokes = true,
}: LabelSheetProps) => {
  const swap = { duration: still ? 0.4 : duration, still };

  return (
    <article
      data-slot="coffee-label-sheet"
      className="relative h-[37.5em] w-[23.75em] transition-transform duration-500 ease-[cubic-bezier(0.25,1,0.5,1)] select-none motion-reduce:transition-none pointer-fine:hover:-translate-y-1"
    >
      <div
        className="absolute inset-[0.75em] shadow-[0_20px_40px_-10px_rgb(60_45_30/0.28),0_2px_8px_rgb(60_45_30/0.12)]"
        style={{ backgroundColor: paper }}
      />
      <PaintedSheet
        blots={origin.blots}
        drop={drop}
        still={still}
        settings={{ duration, grain, paper, pigment, roughness, seed }}
      />
      <Button
        aria-label={`${origin.name}. Pour the next origin, ${upcoming.name}`}
        onClick={onPour}
        className="absolute inset-0 cursor-pointer rounded-sm outline-offset-2 outline-[#2a2a2c] focus-visible:outline-2"
      />

      {showStrokes && (
        <svg
          viewBox={`0 0 ${SHEET.width} ${SHEET.height}`}
          className="pointer-events-none absolute inset-0 size-full"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          aria-hidden
        >
          {origin.strokes.map((path, strokeIndex) => (
            <motion.path
              key={["stem", "vein", "left", "right"][strokeIndex]}
              initial={false}
              animate={{ d: path }}
              transition={{ duration: still ? 0 : duration * 0.6, ease: [0.3, 0, 0.2, 1] }}
              strokeDasharray={strokeIndex === 1 ? "2.5 5" : undefined}
              strokeOpacity={[0.62, 0.45, 0.36, 0.36][strokeIndex]}
              strokeWidth={strokeIndex === 0 ? 0.95 : 0.75}
            />
          ))}
        </svg>
      )}

      <div className="pointer-events-none absolute inset-0 text-center [text-shadow:0_1px_0_rgb(255_255_255/0.6)]">
        <header className="absolute inset-x-[2.5em] top-[3.25em]">
          <p className={cn("tracking-[0.2em] uppercase", GARAMOND)}>
            <span className="block truncate text-[0.9em] font-semibold text-[#45434a]">
              {brand}
            </span>
          </p>
          <p lang="hi" className={cn("mt-[0.25em]", GOTU)}>
            <span className="text-[0.875em] text-[#6a676c]">{brandHindi}</span>
          </p>
        </header>

        <div className="absolute inset-x-[1.5em] top-[15.6em]">
          <h3 lang="hi" className="font-['Eczar','Noto_Serif_Devanagari',serif] font-semibold">
            <span className="block text-[2.625em] leading-[1.25] [text-shadow:none]">
              <InkSwap swapKey={origin.id} {...swap}>
                <span
                  className="-my-[0.3em] block bg-clip-text px-[0.15em] py-[0.3em] text-transparent drop-shadow-[0_1px_0_rgb(255_255_255/0.55)]"
                  style={{
                    backgroundImage: `linear-gradient(45deg, ${origin.ink[0]}, ${origin.ink[1]})`,
                  }}
                >
                  {origin.title}
                </span>
              </InkSwap>
            </span>
          </h3>
          <p className={cn("mt-[0.3em] font-medium italic", GARAMOND)}>
            <span className="block text-[1.6em] leading-tight">
              <InkSwap swapKey={origin.id} {...swap} delay={duration * 0.04}>
                {origin.name}
              </InkSwap>
            </span>
          </p>
        </div>

        <dl className="absolute inset-x-[2.5em] top-[29.4em] grid grid-cols-3 gap-[0.5em] border-t border-black/12 pt-[1.5em]">
          <Fact label="Process" lines={origin.process} swap={{ ...swap, delay: duration * 0.26 }} />
          <Fact label="Roast" lines={origin.roast} swap={{ ...swap, delay: duration * 0.3 }} />
          <Fact label="Notes" lines={origin.notes} swap={{ ...swap, delay: duration * 0.34 }} />
        </dl>

        <div className="absolute top-[26.2em] right-[3.6em] size-[4.1em]">
          <AnimatePresence initial={false}>
            <motion.div
              key={origin.id}
              className="absolute inset-0 grid place-content-center rounded-full border border-current mix-blend-multiply [text-shadow:none]"
              style={{ color: origin.stamp }}
              initial={{ opacity: 0, rotate: still ? -15 : -4, scale: still ? 1 : 1.5 }}
              animate={{ opacity: 0.92, rotate: -15, scale: 1 }}
              exit={{ opacity: 0, transition: { duration: 0.25 } }}
              transition={{
                bounce: 0.25,
                delay: still ? 0 : duration * 0.72,
                opacity: { delay: still ? 0 : duration * 0.72, duration: 0.12 },
                type: "spring",
                visualDuration: 0.28,
              }}
            >
              <span
                className={cn(
                  "text-[0.76em] leading-[1.15] font-semibold tracking-[0.04em] uppercase",
                  GARAMOND,
                )}
              >
                Batch
                <br />
                {origin.batch}
              </span>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </article>
  );
};

const useIdleTour = (
  areaRef: RefObject<HTMLElement | null>,
  enabled: boolean,
  interval: number,
  onTick: () => void,
) => {
  const tick = useEffectEvent(onTick);

  useEffect(() => {
    const node = areaRef.current;

    if (!enabled || !node) {
      return noop;
    }

    let timer = 0;

    const schedule = (delay: number) => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        tick();
        schedule(interval * 1000);
      }, delay);
    };

    const resumeLater = () => {
      schedule(RESUME_DELAY);
    };

    const listeners = new AbortController();
    const { signal } = listeners;

    node.addEventListener("pointerdown", resumeLater, { signal });
    node.addEventListener("pointermove", resumeLater, { signal });
    node.addEventListener("keydown", resumeLater, { signal });
    schedule(interval * 1000);

    return () => {
      listeners.abort();
      window.clearTimeout(timer);
    };
  }, [areaRef, enabled, interval]);
};

interface LabelState {
  id: string;
  drop: Drop;
  drops: number;
}

interface LabelAction {
  type: "choose";
  id: string;
  drop?: Drop;
}

const reduceLabel = (state: LabelState, action: LabelAction) =>
  action.id === state.id
    ? state
    : {
        drop: action.drop ?? TOUR_DROPS[state.drops % TOUR_DROPS.length] ?? CENTER,
        drops: state.drops + 1,
        id: action.id,
      };

const dabStyle = (origin: Origin) => {
  const [, wash, core] = origin.blots;

  return {
    background: `radial-gradient(circle at 42% 38%, ${core?.color ?? origin.ink[0]} 0%, ${wash?.color ?? origin.ink[0]} 78%)`,
  } satisfies CSSProperties;
};

export interface CoffeeLabelProps extends SheetOptions {
  origins?: readonly Origin[];
  defaultOrigin?: string;
  showPalette?: boolean;
  /** Move to the next origin on a timer until someone touches the label. */
  autoPlay?: boolean;
  /** Seconds between automatic changes. */
  interval?: number;
  onOriginChange?: (id: string) => void;
}

export const CoffeeLabel = ({
  origins = ORIGINS,
  defaultOrigin,
  brand,
  brandHindi,
  paper,
  roughness,
  pigment,
  grain,
  seed,
  duration = DEFAULT_DURATION,
  showStrokes,
  showPalette = true,
  autoPlay = true,
  interval = 4,
  onOriginChange,
  className,
  ...props
}: CoffeeLabelProps & Omit<ComponentProps<"div">, keyof CoffeeLabelProps>) => {
  const areaRef = useRef<HTMLDivElement>(null);
  const still = useReducedMotion() ?? false;

  const [state, dispatch] = useReducer(reduceLabel, {
    drop: CENTER,
    drops: 0,
    id: defaultOrigin ?? origins[0]?.id ?? "",
  });

  const index = Math.max(
    0,
    origins.findIndex((entry) => entry.id === state.id),
  );

  const origin = origins[index];
  const upcoming = origins[(index + 1) % origins.length];

  const choose = (id: string, drop?: Drop) => {
    dispatch({ drop, id, type: "choose" });

    if (id !== state.id) {
      onOriginChange?.(id);
    }
  };

  useIdleTour(
    areaRef,
    autoPlay && !still && origins.length > 1,
    Math.max(interval, duration + 0.4),
    () => {
      if (upcoming && !document.hidden) {
        choose(upcoming.id);
      }
    },
  );

  if (!origin || !upcoming) {
    return null;
  }

  const pourAt = (event: MouseEvent<HTMLElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const isKeyboard = event.detail === 0;

    choose(
      upcoming.id,
      isKeyboard
        ? CENTER
        : {
            x: ((event.clientX - box.left) / box.width) * SHEET.width,
            y: ((event.clientY - box.top) / box.height) * SHEET.height,
          },
    );
  };

  return (
    <div
      data-slot="coffee-label"
      className={cn("text-[16px] text-[#2a2a2c]", className)}
      {...props}
    >
      <link rel="stylesheet" href={FONTS} precedence="default" />
      <div ref={areaRef} className="flex flex-col items-center gap-[1.5em]">
        <LabelSheet
          origin={origin}
          upcoming={upcoming}
          drop={state.drop}
          still={still}
          onPour={pourAt}
          brand={brand}
          brandHindi={brandHindi}
          paper={paper}
          roughness={roughness}
          pigment={pigment}
          grain={grain}
          seed={seed}
          duration={duration}
          showStrokes={showStrokes}
        />

        {showPalette && (
          <RadioGroup
            aria-label="Origin"
            value={origin.id}
            onValueChange={(id) => {
              choose(id);
            }}
            className="flex gap-[0.5em]"
          >
            {origins.map((entry) => (
              <Radio.Root
                key={entry.id}
                value={entry.id}
                aria-label={entry.name}
                className="group relative grid size-[2.5em] cursor-pointer place-items-center rounded-full outline-offset-0 outline-[#2a2a2c] focus-visible:outline-2"
              >
                <span
                  className="size-[1.25em] rotate-12 rounded-[56%_44%_48%_52%/46%_54%_46%_54%] opacity-75 mix-blend-multiply transition-[scale,opacity,rotate] duration-300 ease-out group-data-checked:scale-140 group-data-checked:rotate-45 group-data-checked:opacity-100 motion-reduce:transition-none pointer-fine:group-hover:opacity-100"
                  style={dabStyle(entry)}
                />
              </Radio.Root>
            ))}
          </RadioGroup>
        )}
      </div>
    </div>
  );
};
