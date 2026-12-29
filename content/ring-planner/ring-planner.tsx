"use client";

import { mergeProps } from "@base-ui/react/merge-props";
import { Tabs } from "@base-ui/react/tabs";
import { cn } from "cn";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from "react";
import type { ComponentProps, KeyboardEvent } from "react";

import { buildSpreads, describeDay, describeMonth, parseTime } from "./calendar";
import type { PlannerSpread } from "./calendar";
import { PlannerContext } from "./planner-context";
import { PlannerPage } from "./planner-pages";
import { plannerReducer } from "./planner-state";
import type { PlannerBook } from "./planner-state";
import { RingBinder } from "./ring-binder";
import type { RenderPage, RingMetal } from "./ring-binder";
import { SAMPLE_BOOK } from "./sample-book";
import { useTour } from "./use-tour";

const FONTS =
  "https://fonts.googleapis.com/css2?family=Lora:ital,wght@0,400;0,600;1,400&family=Raleway:wght@400;500;600&display=swap";

const SINGLE_BELOW = 700;

const rest = () => {
  void 0;
};

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

const layoutFor = (width: number, height: number) => {
  if (width < SINGLE_BELOW) {
    return {
      height: clamp(height - 48, 660, 760),
      scale: 1,
      single: true,
      width: Math.min(width - 60, 480),
    };
  }

  return {
    height: 700,
    scale: clamp(Math.min((width - 104) / 1000, (height * 0.82) / 700), 0.55, 1.35),
    single: false,
    width: 500,
  };
};

export interface RingPlannerProps {
  /** First month in the binder, `YYYY-MM`. */
  firstMonth?: string;
  /** How many months, one tab each. */
  months?: number;
  /** The day it opens at, `YYYY-MM-DD`. */
  today?: string;
  /** Where the "now" rule sits on today's schedule, `HH:MM`. */
  now?: string;
  /** Entries it starts with, keyed by day or month. */
  defaultBook?: PlannerBook;
  onBookChange?: (book: PlannerBook) => void;
  accent?: string;
  blush?: string;
  paper?: string;
  desk?: string;
  metal?: RingMetal;
  rings?: number;
  curl?: number;
  /** Seconds one leaf takes to cross. */
  duration?: number;
  /** Most leaves shown turning when a tab is pressed. */
  riffle?: number;
  /** Turns its own pages until someone touches it. */
  autoplay?: boolean;
  /** Seconds without input before autoplay picks up again. */
  idle?: number;
}

type PlannerColors = Pick<RingPlannerProps, "accent" | "blush" | "desk" | "paper">;

const themeOf = ({
  accent = "#ba6d73",
  blush = "#f1baba",
  desk = "#eae6e1",
  paper = "#fdfbf9",
}: PlannerColors) => ({
  "--accent": accent,
  "--accent-ink": `color-mix(in srgb, ${accent} 88%, black)`,
  "--blush": blush,
  "--desk": desk,
  "--ink": "#171717",
  "--ink-done": "#a39e99",
  "--ink-faint": "rgba(23, 23, 23, 0.08)",
  "--ink-light": "#857f79",
  "--ink-medium": "#5a5652",
  "--paper": paper,
  "--paper-fold": `color-mix(in srgb, ${paper} 92%, #2a1c0c)`,
  "--paper-turn": `color-mix(in srgb, ${paper} 96.5%, #2a1c0c)`,
  "--serif": '"Lora", Georgia, serif',
});

const useStageSize = () => {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ height: 900, width: 1440 });

  useLayoutEffect(() => {
    const root = ref.current;

    const measure = () => {
      if (root) {
        setSize({ height: root.clientHeight, width: root.clientWidth });
      }
    };

    const observer = new ResizeObserver(measure);

    measure();

    if (root) {
      observer.observe(root);
    }

    return () => {
      observer.disconnect();
    };
  }, []);

  return { ref, size };
};

const nameOf = (spread: PlannerSpread) => {
  if (spread.kind === "month") {
    const month = describeMonth(spread.key);

    return `${month.name} ${month.year}`;
  }

  const day = describeDay(spread.key);

  return `${day.weekday}, ${day.long}`;
};

interface MonthTabsProps {
  months: PlannerSpread[];
  onOpen: (key: string) => void;
}

const MonthTabs = ({ months, onOpen }: MonthTabsProps) => (
  <Tabs.List
    aria-label="Months"
    className="absolute top-[50px] -right-10 flex w-10 flex-col items-start gap-3 pl-[5px]"
  >
    {months.map((month) => (
      <Tabs.Tab
        key={month.key}
        aria-label={describeMonth(month.key).name}
        className="cursor-pointer rounded-r-lg border border-l-0 border-(--paper-fold) bg-(--paper) px-2.5 py-4 text-[11.2px] leading-[13px] tracking-[2px] text-(--ink-light) uppercase shadow-[4px_4px_10px_rgba(0,0,0,0.03)] outline-0 outline-offset-2 outline-(--accent) transition-[translate,color,box-shadow] duration-300 [writing-mode:vertical-rl] hover:translate-x-0.5 hover:text-(--ink-medium) focus-visible:outline-2 data-active:translate-x-1 data-active:bg-white data-active:font-semibold data-active:text-(--accent-ink) data-active:shadow-[6px_4px_12px_rgba(0,0,0,0.05)]"
        value={month.key}
        onClick={() => {
          onOpen(month.key);
        }}
      >
        {describeMonth(month.key).name.slice(0, 3)}
      </Tabs.Tab>
    ))}
  </Tabs.List>
);

const usePages = (options: {
  firstMonth: string;
  months: number;
  single: boolean;
  today: string;
}) => {
  const { firstMonth, months, single, today } = options;
  const spreads = useMemo(() => buildSpreads(firstMonth, months), [firstMonth, months]);

  const home =
    Math.max(
      0,
      spreads.findIndex((spread) => spread.key === today),
    ) * 2;

  const [page, setPage] = useState(home);
  const last = spreads.length * 2 - 1;
  const at = clamp(page, 0, last);

  const open = useCallback(
    (key: string) => {
      const index = spreads.findIndex((spread) => spread.key === key);

      if (index !== -1) {
        setPage(index * 2);
      }
    },
    [spreads],
  );

  const renderPage = useCallback<RenderPage>(
    (stop, side, live) => {
      const flat = single ? stop : stop * 2 + (side === "right" ? 1 : 0);
      const spread = spreads[Math.floor(flat / 2)];

      if (!spread || (single && side === "left")) {
        return null;
      }

      return <PlannerPage live={live} side={flat % 2 === 0 ? "left" : "right"} spread={spread} />;
    },
    [single, spreads],
  );

  const spread = spreads[Math.floor(at / 2)];

  return {
    at,
    home: () => {
      setPage(home);
    },
    open,
    renderPage,
    setPage,
    spread: spread ?? ({ key: today, kind: "day", month: firstMonth } satisfies PlannerSpread),
    spreads,
    step: (direction: number) => {
      setPage(clamp(at + direction * (single ? 1 : 2), 0, last));
    },
  };
};

const directionOf = (key: string) => {
  if (key === "ArrowRight" || key === "PageDown") {
    return 1;
  }

  return key === "ArrowLeft" || key === "PageUp" ? -1 : 0;
};

interface TourMoves {
  home: () => void;
  jump: () => void;
  next: () => void;
  tick: () => void;
}

const tourOf = ({ home, jump, next, tick }: TourMoves) => [
  { act: rest, peek: true, wait: 1.1 },
  { act: next, wait: 0.6 },
  { act: tick, wait: 1.8 },
  { act: next, wait: 1.1 },
  { act: jump, wait: 1.6 },
  { act: home, wait: 2.2 },
  { act: rest, wait: 1.6 },
];

export const RingPlanner = ({
  firstMonth = "2024-01",
  months = 5,
  today = "2024-03-21",
  now = "10:43",
  defaultBook = SAMPLE_BOOK,
  onBookChange,
  accent,
  blush,
  paper,
  desk,
  metal,
  rings,
  curl,
  duration,
  riffle,
  autoplay = false,
  idle = 6,
  className,
  style,
  ...props
}: RingPlannerProps & Omit<ComponentProps<"section">, keyof RingPlannerProps | "children">) => {
  const { ref, size } = useStageSize();
  const panelRef = useRef<HTMLDivElement>(null);
  const layout = layoutFor(size.width, size.height);
  const { scale, single } = layout;
  const pages = usePages({ firstMonth, months, single, today });
  const { at, open, renderPage, setPage, spread, spreads } = pages;

  const [state, dispatch] = useReducer(plannerReducer, {
    book: defaultBook,
    editing: "",
    refocus: "",
    serial: 1,
  });

  useEffect(() => {
    onBookChange?.(state.book);
  }, [onBookChange, state.book]);

  const openers = spreads.filter((candidate) => candidate.kind === "month");

  const { bind, peek } = useTour({
    enabled: autoplay && state.editing === "",
    idle,
    steps: tourOf({
      home: pages.home,
      jump: () => {
        const later = openers.filter((candidate) => candidate.month > spread.month);

        open((later[1] ?? later[0] ?? openers[0])?.key ?? today);
      },
      next: () => {
        pages.step(1);
      },
      tick: () => {
        const task = state.book[spread.key]?.tasks?.find((candidate) => candidate.done !== true);

        if (task) {
          dispatch({ done: true, id: task.id, page: spread.key, type: "toggle-task" });
        }
      },
    }),
  });

  const { onKeyDown, ...touches } = bind;

  const context = useMemo(
    () => ({ dispatch, now: parseTime(now), onOpen: open, scale, single, state, today }),
    [now, open, scale, single, state, today],
  );

  const turnByKey = (event: KeyboardEvent<HTMLElement>) => {
    const direction = directionOf(event.key);

    if (event.defaultPrevented || direction === 0) {
      return;
    }

    event.preventDefault();

    if (event.target instanceof Element && event.target.closest('[data-slot="binder-page"]')) {
      panelRef.current?.focus({ preventScroll: true });
    }

    pages.step(direction);
  };

  return (
    <section
      aria-label="Planner"
      {...mergeProps<"section">(touches, props)}
      ref={ref}
      data-slot="ring-planner"
      className={cn(
        "relative flex size-full min-h-[708px] items-center overflow-hidden bg-(--desk) bg-[radial-gradient(circle_at_50%_0%,color-mix(in_srgb,var(--desk),white_52%)_0%,var(--desk)_100%)] font-[Raleway,ui-sans-serif,system-ui,sans-serif] text-(--ink) antialiased",
        single ? "justify-end" : "justify-center",
        className,
      )}
      style={{ ...themeOf({ accent, blush, desk, paper }), ...style }}
    >
      <link href={FONTS} precedence="default" rel="stylesheet" />
      <PlannerContext value={context}>
        <Tabs.Root
          className={cn("relative shrink-0", single && "mr-11")}
          orientation="vertical"
          style={{ scale }}
          value={spread.month}
          onKeyDown={(event) => {
            onKeyDown();
            turnByKey(event);
          }}
        >
          <MonthTabs months={openers} onOpen={open} />
          <Tabs.Panel
            ref={panelRef}
            className="rounded-xl outline-0 outline-offset-4 outline-(--accent) focus-visible:outline-2"
            value={spread.month}
          >
            <RingBinder
              key={single ? "single" : "spread"}
              count={single ? spreads.length * 2 : spreads.length}
              curl={curl}
              duration={duration}
              metal={metal}
              nextLabel={single ? "Next page" : "Next day"}
              pageHeight={layout.height}
              pageWidth={layout.width}
              peek={peek ? "right" : null}
              previousLabel={single ? "Previous page" : "Previous day"}
              renderPage={renderPage}
              riffle={riffle}
              rings={rings}
              single={single}
              value={single ? at : Math.floor(at / 2)}
              onValueChange={(next) => {
                setPage(single ? next : next * 2);
              }}
            />
          </Tabs.Panel>
        </Tabs.Root>
      </PlannerContext>
      <p aria-live="polite" className="sr-only">
        {nameOf(spread)}
      </p>
    </section>
  );
};
