"use client";

import "./hero.css";

import Link from "next/link";
import { useInView } from "@repo/ui/hooks/use-in-view";
import { useReducedMotion } from "@repo/ui/hooks/use-reduced-motion";

import { HeroIcon } from "./hero-icon.tsx";
import { HeroSearch } from "./hero-search.tsx";

/** The home page's opening: what the gallery is for, and a prompt box that searches it. */
export const Hero = ({ count }: { count: number }) => {
  const { inView, ref } = useInView<HTMLElement>("0px");
  const reducedMotion = useReducedMotion();

  return (
    <section
      ref={ref}
      data-paused={inView ? undefined : ""}
      className="hero rule-b flex flex-col items-center px-4 py-14 text-center sm:py-18"
    >
      <h1 className="text-4xl leading-[1.1] font-medium tracking-tighter sm:text-5xl">
        Give your agent
        <br /> better <HeroIcon playing={inView && !reducedMotion} /> taste
      </h1>
      <p className="text-muted-foreground mt-4 max-w-md text-base leading-6">
        A curated collection of {count} components that spark joy. Search it here, or{" "}
        <Link
          href="/install/mcp"
          className="text-foreground decoration-foreground/30 hover:decoration-foreground whitespace-nowrap underline underline-offset-4 transition-colors"
        >
          connect your agent
        </Link>{" "}
        and let it pick.
      </p>
      <HeroSearch />
    </section>
  );
};
