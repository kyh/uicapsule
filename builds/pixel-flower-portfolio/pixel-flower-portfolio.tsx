"use client";

import { useRef, useState } from "react";
import type { ComponentProps } from "react";
import { cn } from "cn";
import { useReducedMotion } from "motion/react";

import { Contact } from "./contact";
import { defaultWorks } from "./content";
import type { Work, WorkFilter } from "./content";
import { PixelFlower, PixelGarden } from "./pixel-garden";
import { SiteHeader } from "./site-header";
import { Works } from "./works";

const FONTS =
  "https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@1,400&family=Space+Mono:wght@400;700&display=swap";

const GRID =
  "bg-[linear-gradient(to_right,rgb(255_255_255/0.08)_1px,transparent_1px),linear-gradient(to_bottom,rgb(255_255_255/0.08)_1px,transparent_1px)] bg-size-[60px_60px] mask-[radial-gradient(circle_at_center,black_60%,transparent_100%)]";

const theme = (background: string, name: string) => ({
  "--pf-accent": "#FDE047",
  "--pf-blue": background,
  "--pf-deep": `color-mix(in srgb, ${background} 75%, black)`,
  "--pf-fit": Math.min(1.1, 9 / Math.max(1, name.length)),
});

const defaultAvailability = ["Available for freelance", "Jul 2024"];

const defaultSocials = ["IG", "LI", "TW"];

const splitName = (name: string) => {
  const at = name.toLowerCase().lastIndexOf("i");

  return at === -1
    ? { after: "", before: name }
    : { after: name.slice(at + 1), before: name.slice(0, at) };
};

interface OwnProps {
  about?: string;
  availability?: string[];
  background?: string;
  contactHeading?: string;
  contactNote?: string;
  edition?: string;
  garden?: Omit<ComponentProps<typeof PixelGarden>, "children">;
  grid?: boolean;
  legal?: string[];
  location?: string;
  name?: string;
  role?: string;
  socials?: string[];
  works?: Work[];
}

type PixelFlowerPortfolioProps = Omit<ComponentProps<"div">, keyof OwnProps> & OwnProps;

export const PixelFlowerPortfolio = ({
  about = "I draw, model and animate small worlds, mostly the kind with weather in them. I like few colours, visible pixels and things that move when you brush past.",
  availability = defaultAvailability,
  background = "#0044CC",
  className,
  contactHeading = "say hello",
  contactNote = "Tell me about the thing you want to make and when it has to be in flower.",
  edition = "Portfolio 2024",
  garden,
  grid = true,
  legal,
  location = "Based in Paris",
  name = "delphine",
  role = "Creative developer",
  socials = defaultSocials,
  style,
  works = defaultWorks,
  ...props
}: PixelFlowerPortfolioProps) => {
  const [filter, setFilter] = useState<WorkFilter>("all");
  const worksRef = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion() ?? false;
  const { after, before } = splitName(name);
  const smallPrint = legal ?? [`© 2024 ${name}`, "All rights reserved"];

  return (
    <div
      data-slot="pixel-flower-portfolio"
      className={cn(
        "@container/page w-full overflow-x-clip bg-(--pf-blue) font-[Space_Mono,ui-monospace,monospace] text-white antialiased selection:bg-yellow-400 selection:text-blue-900",
        className,
      )}
      style={{ ...theme(background, name), ...style }}
      {...props}
    >
      <link rel="stylesheet" href={FONTS} precedence="default" />
      <PixelGarden
        aria-label="Introduction"
        {...garden}
        className={cn("flex h-svh min-h-130 flex-col", garden?.className)}
      >
        {grid ? (
          <div aria-hidden="true" className={cn("pointer-events-none absolute inset-0", GRID)} />
        ) : null}
        <SiteHeader
          edition={edition}
          socials={socials}
          onPickWork={(next) => {
            setFilter(next);
            worksRef.current?.scrollIntoView({ behavior: reduced ? "auto" : "smooth" });
          }}
        />
        <div className="flex flex-1 flex-col items-center justify-center pb-20">
          <div className="relative cursor-default select-none">
            <h1 className="sr-only">{name}</h1>
            <div className="flex items-end text-[calc(24cqw*var(--pf-fit))] leading-none tracking-tighter italic drop-shadow-2xl [font-family:'Playfair_Display',Georgia,serif] @3xl/page:text-[calc(16cqw*var(--pf-fit))]">
              <span aria-hidden="true" data-ground="">
                {before}
              </span>
              <PixelFlower className="mx-[0.03em] w-[0.25em]" />
              <span aria-hidden="true" data-ground="">
                {after}
              </span>
            </div>
            <p className="absolute -top-6 left-4 z-30 animate-[pf-caption_1s_ease-out_1s_both] text-xs font-bold tracking-widest whitespace-nowrap uppercase opacity-80 motion-reduce:animate-none @3xl/page:left-12 @3xl/page:text-sm">
              {role}
            </p>
            <p className="absolute right-4 -bottom-4 z-30 animate-[pf-caption_1s_ease-out_1.5s_both] text-xs font-bold tracking-widest whitespace-nowrap uppercase opacity-80 motion-reduce:animate-none @3xl/page:right-12 @3xl/page:text-sm">
              {location}
            </p>
          </div>
        </div>
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30 flex items-end justify-between gap-4 p-6 text-[0.625rem] font-bold tracking-wider uppercase opacity-70 @3xl/page:text-xs">
          <div className="flex flex-col gap-2">
            {availability.map((line) => (
              <span key={line}>{line}</span>
            ))}
          </div>
          <a
            href="#works"
            className="pointer-events-auto mb-2 animate-bounce whitespace-nowrap outline-0 hover:text-(--pf-accent) focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white motion-reduce:animate-none"
          >
            ↓ Scroll
          </a>
          <div className="flex flex-col gap-2 text-right">
            {smallPrint.map((line) => (
              <span key={line}>{line}</span>
            ))}
          </div>
        </div>
        <style>
          {
            "@keyframes pf-caption { from { opacity: 0; transform: translateY(10px); } to { opacity: 0.8; transform: translateY(0); } }"
          }
        </style>
      </PixelGarden>
      <main>
        <div ref={worksRef}>
          <Works id="works" filter={filter} onFilterChange={setFilter} works={works} />
        </div>
        <section
          id="about"
          aria-labelledby="about-heading"
          className="grid gap-x-8 gap-y-6 px-6 py-24 @3xl/page:grid-cols-[1fr_3fr] @3xl/page:px-12"
        >
          <h2 id="about-heading" className="text-sm font-bold tracking-widest">
            ABOUT
          </h2>
          <p className="text-[clamp(1.75rem,3.6cqw,3.5rem)] leading-[1.2] tracking-tight text-pretty italic [font-family:'Playfair_Display',Georgia,serif]">
            {about}
          </p>
        </section>
        <Contact id="contact" heading={contactHeading} note={contactNote} />
      </main>
      <footer className="flex flex-wrap justify-between gap-4 p-6 text-xs font-bold tracking-wider uppercase opacity-70">
        <p>{smallPrint.join(". ")}</p>
        <p>{location}</p>
      </footer>
    </div>
  );
};
