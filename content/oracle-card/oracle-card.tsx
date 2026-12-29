"use client";

import { useEffect, useEffectEvent, useId, useMemo, useRef } from "react";
import type { ComponentProps, CSSProperties, KeyboardEvent, RefObject } from "react";
import { Button } from "@base-ui/react/button";
import {
  animate,
  AnimatePresence,
  motion,
  useMotionValue,
  usePresence,
  useReducedMotion,
  useSpring,
  useTransform,
} from "motion/react";
import type { PanInfo } from "motion/react";
import { cn } from "cn";

import { CardBack, CardFront } from "./card-face";
import type { CardBackProps, OracleCardData, Print } from "./card-face";
import { emblems } from "./emblems";
import { useDeck } from "./use-deck";
import type { DeckOptions } from "./use-deck";
import { useGaze } from "./use-gaze";
import type { Gaze } from "./use-gaze";

const FONT_SHEET =
  "https://fonts.googleapis.com/css2?family=Cinzel:wght@400;700;900&family=Cormorant+Garamond:ital,wght@0,400;0,600;1,400;1,600&display=swap";

const FLICK = 90;
const HOME = { bounce: 0.25, type: "spring", visualDuration: 0.4 } as const;
const LEAN = { damping: 20, stiffness: 90 };
const PILE = [-1.5, 1.1, -0.6, 1.9, -1.1, 0.5, -1.8, 0.9];

const DEFAULT_CARDS: readonly OracleCardData[] = [
  {
    emblem: emblems.architect,
    line: "Draw it before you build it",
    numeral: "MMXXIV",
    title: "The Architect",
  },
  { emblem: emblems.tide, line: "Wait one turn, then move", numeral: "MMXXV", title: "The Tide" },
  {
    emblem: emblems.labyrinth,
    line: "The long way is the way",
    numeral: "MMXXVI",
    title: "The Labyrinth",
  },
  {
    emblem: emblems.garden,
    line: "It grows while you sleep",
    numeral: "MMXXVII",
    title: "The Garden",
  },
  {
    emblem: emblems.signal,
    line: "Someone is about to answer",
    numeral: "MMXXVIII",
    title: "The Signal",
  },
  {
    emblem: emblems.astronomer,
    line: "Look up, it already moved",
    numeral: "MMXXIX",
    title: "The Astronomer",
  },
];

interface DrawnCardProps {
  card: OracleCardData;
  back: CardBackProps;
  seed: number;
  gaze: Gaze;
  print: Print;
  side: RefObject<number>;
  flipTime: number;
  bounce: number;
  tilt: number;
  onGrab: () => void;
  onFlick: (step: number) => void;
}

const DrawnCard = ({
  card,
  back,
  seed,
  gaze,
  print,
  side,
  flipTime,
  bounce,
  tilt,
  onGrab,
  onFlick,
}: DrawnCardProps) => {
  const reduced = useReducedMotion() === true;
  const [isPresent, safeToRemove] = usePresence();
  const box = useRef<HTMLSpanElement>(null);
  const isLeaving = useRef(false);

  const x = useMotionValue(0);
  const turn = useMotionValue(reduced ? 0 : 180);
  const lift = useMotionValue(0);
  const layer = useMotionValue(2);
  const opacity = useMotionValue(reduced ? 0 : 1);

  const leanX = useSpring(gaze.x, LEAN);
  const leanY = useSpring(gaze.y, LEAN);
  const rotateZ = useTransform(x, (at) => at * 0.035);
  const rotateX = useTransform(() => (reduced ? 0 : -leanY.get() * tilt));
  const rotateY = useTransform(() => turn.get() + (reduced ? 0 : leanX.get() * tilt));
  const scale = useTransform(lift, (at) => 1 + at * 0.09);
  const y = useTransform(lift, [0, 1], ["0%", "-3%"]);

  const rise = useEffectEvent(() => {
    if (reduced) {
      return [animate(opacity, 1, { duration: 0.25 })];
    }

    turn.set(180 * side.current);

    return [
      animate(turn, 0, { bounce, delay: 0.12, type: "spring", visualDuration: flipTime }),
      animate(lift, [0, 1, 0.12], { duration: flipTime * 1.5, ease: "easeInOut" }),
    ];
  });

  const sink = useEffectEvent(() => {
    isLeaving.current = true;

    if (reduced) {
      return [animate(opacity, 0, { duration: 0.2, onComplete: () => safeToRemove?.() })];
    }

    const out = side.current * (box.current?.offsetWidth ?? 320) * 0.92;
    const time = flipTime * 1.5;
    layer.set(3);

    return [
      animate(x, [x.get(), out, 0], {
        duration: time,
        ease: ["easeOut", "easeInOut"],
        onComplete: () => safeToRemove?.(),
        onUpdate: () => {
          if (Math.abs(turn.get()) > 60) {
            layer.set(0);
          }
        },
        times: [0, 0.45, 1],
      }),
      animate(turn, side.current * 180, {
        delay: time * 0.18,
        duration: time * 0.55,
        ease: "easeInOut",
      }),
      animate(lift, 0, { duration: time * 0.6 }),
    ];
  });

  useEffect(() => {
    const motions = isPresent ? rise() : sink();

    return () => {
      for (const running of motions) {
        running.stop();
      }
    };
  }, [isPresent]);

  const settle = ({ offset, velocity }: PanInfo) => {
    if (isLeaving.current) {
      return;
    }

    const thrown = offset.x + velocity.x * 0.15;

    if (Math.abs(thrown) > FLICK) {
      onFlick(thrown < 0 ? -1 : 1);
    } else {
      animate(x, 0, HOME);
    }
  };

  return (
    <motion.span
      ref={box}
      data-slot="oracle-card-drawn"
      className="absolute inset-0 block cursor-grab touch-pan-y perspective-[1100px] active:cursor-grabbing"
      drag={isPresent ? "x" : false}
      dragMomentum={false}
      onDragStart={onGrab}
      onDragEnd={(_event, info) => {
        settle(info);
      }}
      style={{ opacity, rotateZ, x, zIndex: layer }}
    >
      <motion.span
        className="absolute inset-0 block transform-3d"
        style={{ rotateX, rotateY, scale, y }}
      >
        <span className="absolute inset-1 rounded-[calc(var(--spacing)*1)] shadow-[0_20px_50px_rgb(0_0_0/0.5),0_2px_8px_rgb(0_0_0/0.35)]" />
        <CardFront
          card={card}
          seed={seed}
          gaze={gaze}
          print={print}
          delay={reduced ? 0 : 0.1 + flipTime * 0.75}
        />
        <CardBack {...back} className="rotate-y-180" />
      </motion.span>
    </motion.span>
  );
};

export { emblems } from "./emblems";

export interface OracleCardProps extends DeckOptions, Partial<Print> {
  cards?: readonly OracleCardData[];
  /** Heading and small line printed on the back of every card. */
  back?: CardBackProps;
  /** Sheets visible in the pile under the drawn card. */
  pile?: number;
  /** Height of the card in pixels; it shrinks on its own to fit the screen. */
  size?: number;
  /** Seconds a card takes to turn over. */
  flipTime?: number;
  /** Overshoot of the flip, from 0 to 1. */
  bounce?: number;
  /** Lean toward the pointer, in degrees. */
  tilt?: number;
  paper?: string;
  ink?: string;
  accent?: string;
  /** Color of the eye and the gilding. */
  leaf?: string;
}

interface OracleStyle extends CSSProperties {
  "--oracle-accent": string;
  "--oracle-ink": string;
  "--oracle-leaf": string;
  "--oracle-paper": string;
  "--spacing": string;
}

const themeOf = ({
  size = 600,
  paper = "#e8dcca",
  ink = "#1a1512",
  accent = "#8a2323",
  leaf = "#cfb53b",
}: Pick<OracleCardProps, "accent" | "ink" | "leaf" | "paper" | "size">) => {
  const theme: OracleStyle = {
    "--oracle-accent": accent,
    "--oracle-ink": ink,
    "--oracle-leaf": leaf,
    "--oracle-paper": paper,
    "--spacing": `min(${size / 140}px, calc((100vw - 56px) / 80), calc((100dvh - 80px) / 140))`,
  };

  return theme;
};

const DEFAULT_BACK: CardBackProps = { footer: "Est. MMXXIV • Aether & Code", title: "Inquiries" };

export const OracleCard = ({
  cards = DEFAULT_CARDS,
  back = DEFAULT_BACK,
  defaultIndex,
  autoDraw,
  onDraw,
  pile = 4,
  size,
  flipTime = 0.7,
  bounce = 0.28,
  tilt = 8,
  drawTime = 1.8,
  roughness = 1,
  rays = 16,
  paper,
  ink,
  accent,
  leaf,
  className,
  style,
  ...props
}: OracleCardProps & Omit<ComponentProps<"section">, keyof OracleCardProps>) => {
  const root = useRef<HTMLElement>(null);
  const wasDragged = useRef(false);
  const statusId = useId();

  const { draw, draws, hold, index, isTouring, side } = useDeck(cards.length, {
    autoDraw,
    defaultIndex,
    onDraw,
  });

  const gaze = useGaze(root, isTouring);
  const card = cards[index];

  const print = useMemo(() => ({ drawTime, rays, roughness }), [drawTime, rays, roughness]);

  const handlePointerDown = () => {
    wasDragged.current = false;
    hold();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
      event.preventDefault();
      draw(event.key === "ArrowRight" ? 1 : -1);
    }
  };

  const handleClick = () => {
    if (!wasDragged.current) {
      draw();
    }

    wasDragged.current = false;
  };

  const handleGrab = () => {
    wasDragged.current = true;
  };

  return (
    <section
      aria-label="Oracle deck"
      data-slot="oracle-card"
      className={cn("relative h-140 w-80 shrink-0 select-none", className)}
      {...props}
      ref={root}
      style={{ ...style, ...themeOf({ accent, ink, leaf, paper, size }) }}
    >
      <link rel="stylesheet" href={FONT_SHEET} precedence="default" />
      <Button
        data-slot="oracle-card-deck"
        aria-label={draws === 0 ? "Draw a card" : "Draw the next card"}
        aria-describedby={statusId}
        onClick={handleClick}
        onKeyDown={handleKeyDown}
        onPointerDown={handlePointerDown}
        onPointerMove={hold}
        className="absolute inset-0 isolate block size-full cursor-pointer rounded-[calc(var(--spacing)*1)] text-left outline-0 focus-visible:outline-2 focus-visible:outline-offset-24 focus-visible:outline-(--oracle-leaf)"
      >
        <span aria-hidden className="absolute inset-0 z-1 block">
          {PILE.slice(0, pile).map((turn, sheet) => {
            const depth = Math.min(pile, PILE.length) - 1 - sheet;

            return (
              <span
                key={turn}
                className="absolute inset-0 block"
                style={{
                  transform: `translate(${turn}%, calc(var(--spacing) * ${depth * 1.1 + 1})) rotate(${turn}deg)`,
                }}
              >
                {depth === 0 ? (
                  <CardBack {...back} className="shadow-[0_2px_6px_rgb(0_0_0/0.4)]" />
                ) : (
                  <span className="absolute inset-0 rounded-[calc(var(--spacing)*1)] border border-(--oracle-ink) bg-[color-mix(in_oklab,var(--oracle-paper),var(--oracle-ink)_12%)] shadow-[0_3px_10px_rgb(0_0_0/0.45)]" />
                )}
              </span>
            );
          })}
        </span>
        <AnimatePresence>
          {card && draws > 0 ? (
            <DrawnCard
              key={draws}
              card={card}
              back={back}
              seed={index + 1}
              gaze={gaze}
              print={print}
              side={side}
              flipTime={flipTime}
              bounce={bounce}
              tilt={tilt}
              onGrab={handleGrab}
              onFlick={draw}
            />
          ) : null}
        </AnimatePresence>
      </Button>
      <p id={statusId} aria-live={isTouring ? "off" : "polite"} className="sr-only">
        {card && draws > 0 ? `${card.numeral}, ${card.title}. ${card.line}.` : "Face down."}
      </p>
    </section>
  );
};
