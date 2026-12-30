"use client";

import "./hero.css";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { SparklesIcon, StarIcon } from "lucide-react";
import { Button } from "@repo/ui/components/button";
import { useInView } from "@repo/ui/hooks/use-in-view";
import { useReducedMotion } from "@repo/ui/hooks/use-reduced-motion";

import { noop } from "#/lib/noop.ts";
import { HeroCapsule } from "./hero-capsule.tsx";
import { HeroSearch } from "./hero-search.tsx";

const OPEN_MS = 2800;
const CLOSED_MS = 450;

const Smile = () => (
  <svg viewBox="0 0 24 24" fill="none" className="size-full">
    <circle cx="12" cy="12" r="11" className="fill-sky-400" />
    <path
      d="M8.5 8.5v1.5M15.5 8.5v1.5M7 13.5a5.2 5.2 0 0 0 10 0"
      className="stroke-sky-950"
      strokeWidth="2"
      strokeLinecap="round"
    />
  </svg>
);

const joys = [
  <SparklesIcon key="sparkles" className="size-full fill-amber-400 text-amber-500" />,
  <Smile key="smile" />,
  <StarIcon key="star" className="size-full fill-violet-500 text-violet-500" />,
];

const useCapsuleBeat = (playing: boolean) => {
  const [beat, setBeat] = useState(0);
  const open = beat % 2 === 0;

  useEffect(() => {
    if (!playing) {
      return noop;
    }

    const timer = setTimeout(
      () => {
        setBeat((current) => current + 1);
      },
      open ? OPEN_MS : CLOSED_MS,
    );

    return () => {
      clearTimeout(timer);
    };
  }, [open, playing]);

  return { open, round: Math.floor(beat / 2) };
};

const JoyIcon = ({ round }: { round: number }) => {
  const index = round % joys.length;

  return (
    <span
      aria-hidden="true"
      className="bg-card dark:bg-muted relative inline-block size-[1.05em] rounded-[0.28em] align-[-0.2em] shadow-(--surface-outline)"
    >
      <AnimatePresence initial={false}>
        {joys.map((joy, at) =>
          at === index ? (
            <motion.span
              key={at}
              className="absolute inset-[18%]"
              initial={{ opacity: 0, rotate: -40, scale: 0.25 }}
              animate={{ opacity: 1, rotate: 0, scale: 1 }}
              exit={{ opacity: 0, rotate: 40, scale: 0.25 }}
              transition={{ bounce: 0.35, duration: 0.5, type: "spring" }}
            >
              {joy}
            </motion.span>
          ) : null,
        )}
      </AnimatePresence>
    </span>
  );
};

/** The home page's opening: what the gallery is, and a prompt box that searches it. */
export const Hero = ({ count }: { count: number }) => {
  const { inView, ref } = useInView<HTMLElement>("0px");
  const reducedMotion = useReducedMotion();
  const { open, round } = useCapsuleBeat(inView && !reducedMotion);

  return (
    <section
      ref={ref}
      data-paused={inView ? undefined : ""}
      className="hero rule-b flex flex-col items-center px-4 pt-10 pb-12 text-center sm:pt-12 sm:pb-14"
    >
      <HeroCapsule open={open} round={round} />
      <h1 className="mt-5 text-4xl leading-[1.1] font-medium tracking-tighter sm:text-5xl">
        Components that
        <br /> spark <JoyIcon round={round} /> joy
      </h1>
      <p className="text-muted-foreground mt-4 max-w-md text-base leading-6">
        A curated collection of {count} interactive components, ready to drop into your project or
        hand to your coding agent.
      </p>
      <HeroSearch />
      <Button size="lg" className="mt-6" render={<Link href="/install/mcp" />} nativeButton={false}>
        Connect your agent
      </Button>
    </section>
  );
};
