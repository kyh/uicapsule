"use client";

import { useEffect, useEffectEvent, useReducer, useRef, useState } from "react";
import type { ComponentProps, ReactNode } from "react";
import { Radio } from "@base-ui/react/radio";
import { RadioGroup } from "@base-ui/react/radio-group";
import { MotionConfig, motion, useReducedMotion } from "motion/react";
import type { PanInfo, Transition } from "motion/react";
import { cn } from "cn";

import {
  ExploreCard,
  GrainContext,
  HouseNotesCard,
  RegistrationCard,
  WelcomeCard,
} from "./stationery";

const FONTS =
  "https://fonts.googleapis.com/css2?family=Courier+Prime:wght@400;700&family=DM+Sans:wght@500&family=Noto+Serif:ital@0;1&display=swap";

const FAN_WIDTH = 900;
const FAN_HEIGHT = 640;
const FRONT_WIDTH = 420;
const MIN_SCALE = 0.72;
const DRAG_THRESHOLD = 90;
const FLING_LOOKAHEAD = 0.15;
const DRAG_PULL = 260;
const RESUME_DELAY = 6000;
const TUCKED_RISE = 34;

const noop = () => null;

interface Point {
  x: number;
  y: number;
}

interface Slot extends Point {
  rotate: number;
  pull: Point;
}

const FRONT_SLOT: Slot = { pull: { x: 320, y: -50 }, rotate: 0, x: -238, y: 6 };

const SLOTS: readonly Slot[] = [
  FRONT_SLOT,
  { pull: { x: 310, y: -40 }, rotate: -2, x: -162, y: -5 },
  { pull: { x: 70, y: -60 }, rotate: 3, x: 248, y: 10 },
  { pull: { x: 40, y: -210 }, rotate: -3, x: 240, y: -14 },
];

export interface GuesthouseCard {
  id: string;
  /** Name announced when the card is brought to the front. */
  label: string;
  content: ReactNode;
}

const DEFAULT_CARDS: readonly GuesthouseCard[] = [
  { content: <WelcomeCard />, id: "welcome", label: "Welcome card" },
  { content: <ExploreCard />, id: "explore", label: "Explore the area" },
  { content: <RegistrationCard />, id: "registration", label: "Registration card" },
  { content: <HouseNotesCard />, id: "notes", label: "House notes" },
];

interface Pull {
  id: string;
  to: "front" | "back";
  direction?: Point;
}

interface FanState {
  order: readonly string[];
  pull: Pull | null;
}

type FanAction = ({ type: "pull" } & Pull) | { type: "land" };

const settle = ({ order, pull }: FanState) => {
  if (!pull) {
    return order;
  }

  const rest = order.filter((id) => id !== pull.id);

  return pull.to === "front" ? [pull.id, ...rest] : [...rest, pull.id];
};

const reduceFan = (state: FanState, action: FanAction) =>
  action.type === "land"
    ? { order: settle(state), pull: null }
    : {
        order: settle(state),
        pull: { direction: action.direction, id: action.id, to: action.to },
      };

const syncOrder = (order: readonly string[], cards: readonly GuesthouseCard[]) => {
  const ids = cards.map((card) => card.id);

  return [...order.filter((id) => ids.includes(id)), ...ids.filter((id) => !order.includes(id))];
};

interface FanLayout {
  scale: number;
  spread: number;
  tilt: number;
  room: number;
}

const measureFan = (width: number, size: number) => {
  const scale = size * Math.min(1, Math.max(MIN_SCALE, width / FAN_WIDTH));
  const room = (width / scale - FRONT_WIDTH) / (FAN_WIDTH - FRONT_WIDTH);

  return { room: Math.min(1, Math.max(0, room)), scale };
};

const slotAt = (index: number) => SLOTS[Math.min(index, SLOTS.length - 1)] ?? FRONT_SLOT;

const placeCard = (index: number, layout: FanLayout, pull: Pull | null) => {
  const slot = slotAt(index);

  const rest = {
    rotate: slot.rotate * layout.tilt,
    x: slot.x * layout.spread * layout.room,
    y: slot.y + (1.5 - index) * TUCKED_RISE * (1 - layout.room),
  };

  if (!pull) {
    return rest;
  }

  const travel = pull.direction
    ? { x: pull.direction.x * DRAG_PULL, y: pull.direction.y * DRAG_PULL }
    : slot.pull;

  return {
    rotate: rest.rotate + Math.sign(travel.x || 1) * 5 * layout.tilt,
    x: rest.x + travel.x,
    y: rest.y + travel.y,
  };
};

interface FanCardProps {
  card: GuesthouseCard;
  index: number;
  count: number;
  layout: FanLayout;
  pull: Pull | null;
  transition: Transition;
  onPull: (pull: Pull) => void;
}

const FanCard = ({ card, index, count, layout, pull, transition, onPull }: FanCardProps) => {
  const wasDragged = useRef(false);
  const isFront = index === 0;
  const target = placeCard(index, layout, pull);

  const handleDragEnd = (_: PointerEvent, { offset, velocity }: PanInfo) => {
    const x = offset.x + velocity.x * FLING_LOOKAHEAD;
    const y = offset.y + velocity.y * FLING_LOOKAHEAD;
    const distance = Math.hypot(x, y);

    if (distance > DRAG_THRESHOLD) {
      onPull({
        direction: { x: x / distance, y: y / distance },
        id: card.id,
        to: isFront ? "back" : "front",
      });
    }
  };

  return (
    <motion.div
      data-slot="guesthouse-cards-item"
      data-front={isFront ? "" : undefined}
      className="absolute top-1/2 left-1/2 flex size-0 items-center justify-center"
      initial={false}
      animate={{ x: target.x, y: target.y }}
      transition={transition}
      style={{ zIndex: count - index }}
    >
      <motion.div
        className="shrink-0 touch-none"
        drag
        dragMomentum={false}
        dragSnapToOrigin
        dragTransition={{ bounceDamping: 26, bounceStiffness: 260 }}
        onPointerDownCapture={() => {
          wasDragged.current = false;
        }}
        onDragStart={() => {
          wasDragged.current = true;
        }}
        onDragEnd={handleDragEnd}
        onClickCapture={(event) => {
          if (wasDragged.current) {
            wasDragged.current = false;
            event.preventDefault();
            event.stopPropagation();
          }
        }}
        whileDrag="lifted"
        whileHover="hover"
        initial={false}
        animate={pull ? "lifted" : "rest"}
      >
        <motion.div
          className="relative select-none"
          initial={false}
          animate={{ rotate: target.rotate }}
          transition={transition}
        >
          <motion.div
            variants={{
              hover: { scale: 1, y: -6 },
              lifted: { scale: 1.03, y: 0 },
              rest: { scale: 1, y: 0 },
            }}
            transition={transition}
          >
            <motion.div
              className="absolute inset-0 rounded-lg shadow-[0_50px_70px_-20px_rgb(60_40_20/0.45)]"
              variants={{ hover: { opacity: 0.35 }, lifted: { opacity: 1 }, rest: { opacity: 0 } }}
              transition={{ duration: 0.25 }}
            />
            <Radio.Root
              value={card.id}
              aria-label={card.label}
              className="absolute inset-0 cursor-grab rounded-lg shadow-[0_25px_50px_-12px_rgb(0_0_0/0.25),0_4px_8px_-2px_rgb(0_0_0/0.08)] outline-offset-4 outline-[#1f1f1f] focus-visible:outline-2 active:cursor-grabbing"
            />
            <div className="pointer-events-none relative" inert={!isFront}>
              {card.content}
            </div>
          </motion.div>
        </motion.div>
      </motion.div>
    </motion.div>
  );
};

const useStage = () => {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    if (!ref.current) {
      return noop;
    }

    const observer = new ResizeObserver(([entry]) => {
      setWidth(entry?.contentRect.width ?? 0);
    });

    observer.observe(ref.current);

    return () => {
      observer.disconnect();
    };
  }, []);

  return { ref, width };
};

export interface GuesthouseCardsProps {
  /** Cards from front to back. */
  cards?: readonly GuesthouseCard[];
  /** Horizontal opening of the fan; 0 piles the cards up. */
  spread?: number;
  /** Multiplier on each card's resting angle. */
  tilt?: number;
  /** Scale of the whole fan. */
  size?: number;
  /** Paper grain strength, 0 to 1. */
  grain?: number;
  /** Seconds a card takes to reach its place. */
  duration?: number;
  /** Spring bounce, 0 to 1. */
  bounce?: number;
  /** Pull a card on a timer until someone touches the fan. */
  autoPlay?: boolean;
  /** Seconds between automatic pulls. */
  interval?: number;
  onFrontChange?: (id: string) => void;
}

export const GuesthouseCards = ({
  cards = DEFAULT_CARDS,
  spread = 1,
  tilt = 1,
  size = 1,
  grain = 0.4,
  duration = 0.5,
  bounce = 0.22,
  autoPlay = true,
  interval = 2.6,
  onFrontChange,
  className,
  style,
  ...props
}: GuesthouseCardsProps & Omit<ComponentProps<"div">, keyof GuesthouseCardsProps>) => {
  const stage = useStage();
  const reduced = useReducedMotion() ?? false;

  const [state, dispatch] = useReducer(reduceFan, {
    order: cards.map((card) => card.id),
    pull: null,
  });

  const order = syncOrder(state.order, cards);
  const front = syncOrder(settle(state), cards)[0] ?? "";

  const layout: FanLayout = {
    ...measureFan(stage.width || FAN_WIDTH, size),
    spread,
    tilt,
  };

  const transition: Transition = stage.width
    ? { bounce, type: "spring", visualDuration: duration }
    : { duration: 0 };

  const pullCard = (pull: Pull) => {
    dispatch({ type: "pull", ...pull });

    if (reduced) {
      dispatch({ type: "land" });
    }

    if (pull.to === "front") {
      onFrontChange?.(pull.id);
    } else {
      onFrontChange?.(order.find((id) => id !== pull.id) ?? pull.id);
    }
  };

  useEffect(() => {
    if (!state.pull) {
      return noop;
    }

    const timer = setTimeout(() => {
      dispatch({ type: "land" });
    }, duration * 620);

    return () => {
      clearTimeout(timer);
    };
  }, [duration, state.pull]);

  const pullNext = useEffectEvent(() => {
    const last = order.at(-1);

    if (last !== undefined && !document.hidden) {
      pullCard({ id: last, to: "front" });
    }
  });

  const isTouring = autoPlay && !reduced && cards.length > 1;

  useEffect(() => {
    const node = stage.ref.current;

    if (!isTouring || !node) {
      return noop;
    }

    let timer = 0;

    const schedule = (delay: number) => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        pullNext();
        schedule(interval * 1000);
      }, delay);
    };

    const pause = () => {
      window.clearTimeout(timer);
    };

    const resumeLater = () => {
      schedule(RESUME_DELAY);
    };

    const listeners = new AbortController();
    const { signal } = listeners;

    node.addEventListener("pointerdown", pause, { signal });
    node.addEventListener("pointermove", resumeLater, { signal });
    node.addEventListener("keydown", resumeLater, { signal });
    window.addEventListener("pointerup", resumeLater, { signal });
    window.addEventListener("pointercancel", resumeLater, { signal });
    schedule(interval * 1000);

    return () => {
      listeners.abort();
      window.clearTimeout(timer);
    };
  }, [interval, isTouring, stage.ref]);

  return (
    <MotionConfig
      reducedMotion="user"
      transformPagePoint={(point) => ({ x: point.x / layout.scale, y: point.y / layout.scale })}
    >
      <link rel="stylesheet" href={FONTS} precedence="default" />
      <div
        data-slot="guesthouse-cards"
        className={cn("relative w-full max-w-[900px]", className)}
        {...props}
        style={{ height: FAN_HEIGHT * layout.scale, ...style }}
      >
        <GrainContext value={grain}>
          <div ref={stage.ref} className="absolute inset-0">
            <RadioGroup
              aria-label="Guest cards"
              value={front}
              onValueChange={(id) => {
                pullCard({ id, to: "front" });
              }}
              className="absolute inset-0"
              style={{ scale: layout.scale }}
            >
              {cards.map((card) => (
                <FanCard
                  key={card.id}
                  card={card}
                  index={order.indexOf(card.id)}
                  count={cards.length}
                  layout={layout}
                  pull={state.pull?.id === card.id ? state.pull : null}
                  transition={transition}
                  onPull={pullCard}
                />
              ))}
            </RadioGroup>
          </div>
        </GrainContext>
      </div>
    </MotionConfig>
  );
};
