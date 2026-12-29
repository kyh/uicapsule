"use client";

import { useEffect, useId, useReducer } from "react";
import type { ComponentProps, CSSProperties } from "react";
import { Button } from "@base-ui/react/button";
import { X } from "lucide-react";
import { cn } from "cn";

import { AgencyCard, GrowthCurve, LiveStat } from "./card-parts";
import type { CardPalette } from "./card-parts";
import { CHANNELS, ChannelMarks } from "./channel-marks";
import type { Channel } from "./channel-marks";
import { FloatingCard, FloatingCards } from "./floating-cards";
import type { FloatingCardsProps } from "./floating-cards";
import { EngineButton, GoalField } from "./goal-form";
import { SiteHeader } from "./site-header";

export { AgencyCard, GrowthCurve, LiveStat } from "./card-parts";

export type { CardPalette } from "./card-parts";

export { ChannelMarks } from "./channel-marks";

export { FloatingCard, FloatingCards } from "./floating-cards";

const FONTS =
  "https://fonts.googleapis.com/css2?family=Gaegu:wght@400;700&family=Inter:wght@400;500;600&display=swap";

const REV_MS = 950;

export const AGENCY_COPY = {
  brand: "Kinetic.",
  cta: "Start Your Engine",
  error: "tell us a goal first",
  goalTag: "Your goal",
  headline: "what's your growth goal?",
  links: ["Engine", "Showcase", "Growth OS", "Pricing"],
  notes: { managed: "fully managed →", niche: "your niche, amplified", speed: "← built for speed" },
  performance: {
    badge: "Viral",
    body: "Average reach increase across 40+ active partners.",
    tag: "Live Stats",
    title: "Performance",
  },
  placeholder: "Scale my personal brand to 1M...",
  platform: {
    body: "One video, four platforms. Zero friction.",
    tag: "Platform",
    title: "Multi-Channel",
  },
  sent: "got it, it's on the board",
  strategy: {
    body: "Retention-first editing for clips & loops.",
    tag: "Strategy",
    title: "Short-Form Mastery",
  },
  system: {
    body: "End-to-end production for high-output creators.",
    tag: "System",
    title: "Growth Studio",
  },
};

export type AgencyCopy = typeof AGENCY_COPY;

type Vars = CSSProperties & Record<`--${string}`, string>;

interface PinnedGoal {
  id: number;
  slot: 0 | 1;
  text: string;
}

interface AgencyState {
  error: string;
  goal: string;
  goals: readonly PinnedGoal[];
  hops: number;
  note: string;
  reach: number;
  redraws: number;
  revving: boolean;
}

type AgencyAction =
  | { type: "drop"; id: number }
  | { type: "knock"; id: string; strength: number }
  | { type: "pin"; note: string }
  | { type: "refuse"; error: string }
  | { type: "rev" }
  | { type: "type"; goal: string };

const FIRST_STATE: AgencyState = {
  error: "",
  goal: "",
  goals: [],
  hops: 0,
  note: "",
  reach: 0,
  redraws: 0,
  revving: false,
};

const knocked = (state: AgencyState, id: string, strength: number) => {
  switch (id) {
    case "strategy": {
      return { ...state, redraws: state.redraws + 1 };
    }

    case "platform": {
      return { ...state, hops: state.hops + 1 };
    }

    case "performance": {
      return { ...state, reach: state.reach + Math.min(9, Math.ceil(strength / 160)) };
    }

    default: {
      return state;
    }
  }
};

const pinned = (state: AgencyState, note: string) => {
  const kept = state.goals.slice(-1);
  const slot = kept[0]?.slot === 0 ? 1 : 0;
  const id = (state.goals.at(-1)?.id ?? 0) + 1;

  return {
    ...state,
    goal: "",
    goals: [...kept, { id, slot, text: state.goal.trim() }],
    note,
    revving: false,
  } satisfies AgencyState;
};

const reduce = (state: AgencyState, action: AgencyAction) => {
  switch (action.type) {
    case "drop": {
      return { ...state, goals: state.goals.filter((goal) => goal.id !== action.id), note: "" };
    }

    case "knock": {
      return knocked(state, action.id, action.strength);
    }

    case "pin": {
      return pinned(state, action.note);
    }

    case "refuse": {
      return { ...state, error: action.error, note: "" };
    }

    case "rev": {
      return { ...state, error: "", note: "", revving: true };
    }

    case "type": {
      return { ...state, error: "", goal: action.goal, note: "" };
    }

    default: {
      return state;
    }
  }
};

const DOTS = [
  [40, 10],
  [60, 79],
  [5, 80],
  [84.5, 50],
  [30, 90],
  [72, 12],
  [93, 88],
  [52, 24],
  [22, 47],
  [66, 66],
  [8, 20],
  [96, 30],
  [44, 94],
  [35, 70],
  [78, 92],
  [58, 8],
] as const;

interface DotProps {
  className?: string;
  left: number;
  reach: number;
  top: number;
}

const Dot = ({ className, left, reach, top }: DotProps) => {
  const vars: Vars = {
    "--reach": `${String(reach)}px`,
    left: `${String(left)}%`,
    top: `${String(top)}%`,
  };

  return (
    <span
      aria-hidden="true"
      className={cn(
        "absolute size-2 translate-x-[calc(var(--lean-x,0)*var(--reach))] translate-y-[calc(var(--lean-y,0)*var(--reach))] rounded-full bg-[#e4e4e4]",
        className,
      )}
      style={vars}
    />
  );
};

const NOTE =
  "pointer-events-none absolute font-[Gaegu,cursive] text-lg leading-5 text-[#8f8f8f] max-lg:hidden";

const slots = ["top-[42%] left-[4%] w-45", "right-[4%] bottom-[44%] w-50"] as const;

export interface FloatingCardsAgencyProps {
  background?: string;
  channels?: readonly Channel[];
  copy?: AgencyCopy;
  /** Corner radius of every card, in pixels. */
  corner?: number;
  /** Small grey dots drifting behind the cards, up to 16. */
  dots?: number;
  onGoal?: (goal: string) => void;
  palette?: CardPalette;
  /** Weight, bounce, sway and self-tossing of the cards. */
  physics?: Omit<FloatingCardsProps, "onKnock" | "revving">;
  /** Reach the live stat starts from; every knock adds to it. */
  reach?: number;
  /** Multiplies the resting angle of every card. */
  tilt?: number;
}

export const FloatingCardsAgency = ({
  background = "#ffffff",
  channels = CHANNELS,
  copy = AGENCY_COPY,
  corner = 32,
  dots = 4,
  onGoal,
  palette = "pastel",
  physics,
  reach = 412,
  tilt = 1,
  className,
  style,
  ...props
}: FloatingCardsAgencyProps & Omit<ComponentProps<"div">, keyof FloatingCardsAgencyProps>) => {
  const [state, dispatch] = useReducer(reduce, FIRST_STATE);
  const formId = useId();
  const { notes, performance, platform, strategy, system } = copy;
  const card = { corner, palette };

  useEffect(() => {
    if (!state.revving) {
      return () => null;
    }

    const timer = setTimeout(() => {
      dispatch({ note: copy.sent, type: "pin" });
    }, REV_MS);

    return () => {
      clearTimeout(timer);
    };
  }, [copy.sent, state.revving]);

  const theme: Vars = { ...style, "--page": background };

  const submit = () => {
    const goal = state.goal.trim();

    if (goal === "") {
      dispatch({ error: copy.error, type: "refuse" });
      document.querySelector<HTMLInputElement>(`#${CSS.escape(formId)} input`)?.focus();
    } else if (!state.revving) {
      dispatch({ type: "rev" });
      onGoal?.(goal);
    }
  };

  return (
    <div
      data-slot="floating-cards-agency"
      className={cn(
        "relative h-dvh min-h-160 max-md:min-h-185 w-full overflow-hidden bg-(--page) font-[Inter,system-ui,sans-serif] text-[#111] antialiased",
        className,
      )}
      {...props}
      id="top"
      style={theme}
    >
      <link rel="stylesheet" href={FONTS} precedence="default" />
      <SiteHeader brand={copy.brand} links={copy.links} />
      <main className="size-full">
        <FloatingCards
          {...physics}
          className="grid size-full place-items-center"
          revving={state.revving}
          onKnock={(id, strength) => {
            dispatch({ id, strength, type: "knock" });
          }}
        >
          {DOTS.slice(0, dots).map(([left, top], index) => (
            <Dot
              className={index === 3 ? "max-md:hidden" : undefined}
              key={`${String(left)}-${String(top)}`}
              left={left}
              reach={(index + 1) * 40}
              top={top}
            />
          ))}

          <p
            aria-hidden="true"
            className={cn(NOTE, "top-[calc(15%+135px)] left-[calc(10%+254px)]")}
          >
            {notes.speed}
          </p>
          <p
            aria-hidden="true"
            className={cn(NOTE, "right-[calc(13%+254px)] bottom-[calc(25%+44px)]")}
          >
            {notes.managed}
          </p>
          <p
            aria-hidden="true"
            className={cn(NOTE, "bottom-[calc(18.5%+232px)] left-[calc(13%+56px)] -rotate-10")}
          >
            {notes.niche}
          </p>

          <section className="pointer-events-none relative z-10 flex max-w-125 flex-col items-center text-center">
            <h1 className="mb-6 font-[Gaegu,cursive] text-[64px] leading-[0.9] font-bold text-balance max-md:max-w-80 max-md:text-[52px]">
              {copy.headline}
            </h1>
            <GoalField
              className="pointer-events-auto"
              error={state.error}
              id={formId}
              label={copy.headline}
              note={state.note}
              placeholder={copy.placeholder}
              value={state.goal}
              onSubmitGoal={submit}
              onValueChange={(goal) => {
                dispatch({ goal, type: "type" });
              }}
            />
          </section>

          <AgencyCard
            {...card}
            {...strategy}
            className="top-[15%] left-[10%] z-5 max-lg:top-[12%] max-lg:left-[8%] max-md:top-[9.5%] max-md:left-[3%]"
            id="strategy"
            tilt={-3 * tilt}
            tone="sky"
          >
            <GrowthCurve redraw={state.redraws} />
          </AgencyCard>
          <AgencyCard
            {...card}
            body={performance.body}
            className="top-[18.5%] right-[13.5%] z-4 max-lg:top-[14%] max-lg:right-[8%] max-md:top-[13%] max-md:right-[3%]"
            id="performance"
            tag={performance.tag}
            tilt={3 * tilt}
            title={performance.title}
            tone="peach"
          >
            <LiveStat badge={performance.badge} value={reach + state.reach} />
          </AgencyCard>
          <AgencyCard
            {...card}
            {...platform}
            className="bottom-[18.5%] left-[13%] z-3 max-md:bottom-[14%] max-md:left-[3%]"
            id="platform"
            tilt={3 * tilt}
            tone="mint"
          >
            <ChannelMarks channels={channels} hop={state.hops} />
          </AgencyCard>
          <AgencyCard
            {...card}
            {...system}
            className="right-[13%] bottom-[25%] z-2 max-md:right-[3%] max-md:bottom-[17%]"
            id="system"
            tilt={-3 * tilt}
            tone="lilac"
          />
          {state.goals.map(({ id, slot, text }, index) => (
            <FloatingCard
              key={id}
              className={cn(
                "z-6 bg-white p-5 ring-1 ring-black/5 max-md:inset-x-0 max-md:top-[31.5%] max-md:bottom-auto max-md:mx-auto max-md:w-50 max-md:px-4 max-md:py-3",
                slots[slot],
                index < state.goals.length - 1 && "max-md:hidden",
              )}
              corner={Math.min(corner, 24)}
              enterFrom={{ y: -140 }}
              label={`${copy.goalTag}: ${text}`}
              tilt={(slot === 0 ? 4 : -4) * tilt}
            >
              <p className="mb-2 text-[10px] leading-3 font-semibold tracking-[0.05em] text-[#6b6b6b] uppercase max-md:mb-1">
                {copy.goalTag}
              </p>
              <p className="font-[Gaegu,cursive] text-[22px] leading-6 font-bold wrap-break-word max-md:pr-6 max-md:text-lg max-md:leading-5">
                {text}
              </p>
              <Button
                aria-label={`Remove goal: ${text}`}
                className="absolute top-2 right-2 z-10 grid size-8 cursor-pointer place-items-center rounded-full text-[#6b6b6b] outline-0 outline-[#111] hover:bg-black/5 focus-visible:outline-2"
                onClick={() => {
                  dispatch({ id, type: "drop" });
                }}
              >
                <X className="size-3.5" strokeWidth={2.5} />
              </Button>
            </FloatingCard>
          ))}

          <EngineButton
            className="absolute bottom-10 left-1/2 z-20 -translate-x-1/2 max-md:bottom-6"
            form={formId}
            revving={state.revving}
          >
            {copy.cta}
          </EngineButton>
        </FloatingCards>
      </main>
    </div>
  );
};
