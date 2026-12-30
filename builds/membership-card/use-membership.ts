"use client";

import { useEffect, useEffectEvent, useReducer, useRef } from "react";
import { animate, useReducedMotion } from "motion/react";

const RESUME_DELAY = 8000;
const START_DELAY = 1200;

const MONTH = new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric" });

export interface MembershipPlan {
  id: string;
  label: string;
  price: number;
  /** Short billing period after the price, such as "yr". */
  period: string;
}

export type MembershipStatus = "idle" | "processing" | "member";

export interface MembershipOptions {
  /** Plan selected at first; the last one when left out. */
  defaultPlan?: string;
  onPlanChange?: (plan: string) => void;
  /** Called on subscribe. Return a promise to keep the button busy; reject it to go back. */
  onSubscribe?: (plan: MembershipPlan) => Promise<void> | void;
  onCancel?: () => void;
  /** Shortest time the button stays busy, in seconds. */
  processingTime?: number;
  /** Walk through the plans and a sign-up until someone touches the card. Calls no handlers. */
  autoPlay?: boolean;
}

interface MembershipState {
  plan: string | undefined;
  status: MembershipStatus;
  since: string;
  hasFailed: boolean;
  isPaused: boolean;
}

type TourStep = "first" | "last" | "subscribe" | "cancel";

const TOUR: readonly { step: TourStep; hold: number }[] = [
  { hold: 1.7, step: "first" },
  { hold: 1.4, step: "last" },
  { hold: 3.4, step: "subscribe" },
  { hold: 1.8, step: "cancel" },
];

const merge = (state: MembershipState, patch: Partial<MembershipState>) => ({ ...state, ...patch });

export const useMembership = (
  plans: readonly MembershipPlan[],
  {
    defaultPlan,
    onPlanChange,
    onSubscribe,
    onCancel,
    processingTime = 1.6,
    autoPlay = false,
  }: MembershipOptions,
) => {
  const reduced = useReducedMotion() === true;

  const [state, update] = useReducer(merge, {
    hasFailed: false,
    isPaused: false,
    plan: defaultPlan ?? plans.at(-1)?.id,
    since: "",
    status: "idle",
  });

  const plan = plans.find((option) => option.id === state.plan) ?? plans.at(-1);
  const busy = useRef<ReturnType<typeof animate>>(undefined);
  const resume = useRef<ReturnType<typeof setTimeout>>(undefined);
  const attempt = useRef(0);
  const tourAt = useRef(0);
  const isTouring = autoPlay && !reduced && !state.isPaused;

  useEffect(
    () => () => {
      attempt.current += 1;
      busy.current?.stop();
      clearTimeout(resume.current);
    },
    [],
  );

  const process = async (chosen?: MembershipPlan) => {
    attempt.current += 1;
    const { current } = attempt;
    update({ hasFailed: false, status: "processing" });

    const pause = animate(0, 1, { duration: processingTime, ease: "linear" });
    busy.current = pause;

    const charge = async () => {
      if (chosen) {
        await onSubscribe?.(chosen);
      }
    };

    const [charged] = await Promise.allSettled([charge(), pause]);
    const hasFailed = charged.status === "rejected";

    if (attempt.current === current) {
      update({
        hasFailed,
        since: MONTH.format(Date.now()),
        status: hasFailed ? "idle" : "member",
      });
    }
  };

  const choose = (id: string) => {
    update({ hasFailed: false, plan: id });
    onPlanChange?.(id);
  };

  const subscribe = () => {
    if (plan && state.status === "idle") {
      void process(plan);
    }
  };

  const cancel = () => {
    update({ status: "idle" });
    onCancel?.();
  };

  const advanceTour = useEffectEvent(() => {
    if (document.hidden || state.status === "processing") {
      return 1;
    }

    if (state.status === "member") {
      tourAt.current = TOUR.length - 1;
    }

    const { hold, step } = TOUR[tourAt.current % TOUR.length] ?? { hold: 1, step: "last" };
    tourAt.current = (tourAt.current + 1) % TOUR.length;

    if (step === "subscribe") {
      void process();

      return processingTime + hold;
    }

    update(
      step === "cancel"
        ? { status: "idle" }
        : { hasFailed: false, plan: plans.at(step === "first" ? 0 : -1)?.id },
    );

    return hold;
  });

  useEffect(() => {
    if (!isTouring) {
      return () => null;
    }

    let timer: ReturnType<typeof setTimeout>;

    const tick = () => {
      timer = setTimeout(tick, advanceTour() * 1000);
    };

    timer = setTimeout(tick, START_DELAY);

    return () => {
      clearTimeout(timer);
    };
  }, [isTouring]);

  const yieldTour = () => {
    if (!autoPlay) {
      return;
    }

    if (!state.isPaused) {
      update({ isPaused: true });
    }

    clearTimeout(resume.current);
    resume.current = setTimeout(() => {
      update({ isPaused: false });
    }, RESUME_DELAY);
  };

  return {
    cancel,
    choose,
    hasFailed: state.hasFailed,
    isTouring,
    plan,
    since: state.since,
    status: state.status,
    subscribe,
    yieldTour,
  };
};
