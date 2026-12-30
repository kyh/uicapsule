"use client";

import "./hero.css";

import Link from "next/link";
import { useInView } from "@repo/ui/hooks/use-in-view";
import { useReducedMotion } from "@repo/ui/hooks/use-reduced-motion";

import { HeroAgent } from "./hero-agent.tsx";
import { HeroSearch } from "./hero-search.tsx";

/** The home page's opening: what the gallery is for, and a prompt box that searches it. */
export const Hero = () => {
  const { inView, ref } = useInView<HTMLElement>("0px");
  const reducedMotion = useReducedMotion();
  const playing = inView && !reducedMotion;

  return (
    <section
      ref={ref}
      data-paused={inView ? undefined : ""}
      className="hero rule-b flex flex-col items-center px-4 py-14 text-center sm:py-18"
    >
      <h1 className="text-4xl leading-[1.1] font-medium tracking-tighter sm:text-5xl">
        Teach your <br className="sm:hidden" />
        <HeroAgent playing={playing} /> agent taste
      </h1>
      <p className="text-muted-foreground mt-4 max-w-md text-base leading-6 text-balance">
        Hand-picked components that show it what quality looks like.{" "}
        <Link
          href="/install/mcp"
          className="text-foreground decoration-foreground/30 hover:decoration-foreground whitespace-nowrap underline underline-offset-4 transition-colors"
        >
          Connect yours
        </Link>
      </p>
      <HeroSearch playing={playing} />
    </section>
  );
};
