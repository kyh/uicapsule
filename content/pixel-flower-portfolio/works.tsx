"use client";

import type { ComponentProps } from "react";
import { Accordion } from "@base-ui/react/accordion";
import { Toggle } from "@base-ui/react/toggle";
import { ToggleGroup } from "@base-ui/react/toggle-group";
import { cn } from "cn";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";

import { workKinds } from "./content";
import type { Work, WorkFilter, WorkKind } from "./content";
import { PixelBloom } from "./pixel-bloom";
import { nextBloom } from "./sprites";

const kindLabel = (kind: WorkKind) => workKinds.find(({ value }) => value === kind)?.label ?? kind;

const BED = [5, 9, 3, 7, 11, 4, 8, 6, 10, 3, 7, 5];

const FlowerBed = ({ work }: { work: Work }) => (
  <div className="flex h-24 items-end justify-between gap-1 overflow-hidden @3xl/page:justify-start @3xl/page:gap-4">
    {BED.map((stem, index) => (
      <PixelBloom
        key={`${work.title}-${stem}-${BED.indexOf(stem, index)}`}
        bloom={index % 4 === 2 ? nextBloom(work.bloom) : work.bloom}
        stem={stem}
        leaf={index % 3 === 0}
        className="h-auto w-[6%] max-w-7 shrink-0 transition-[clip-path] duration-500 ease-[steps(9)] [clip-path:inset(0)] group-data-starting-style:[clip-path:inset(100%_0_0_0)] motion-reduce:transition-none"
        style={{ transitionDelay: `${index * 45}ms` }}
      />
    ))}
  </div>
);

const WorkRow = ({ index, work }: { index: number; work: Work }) => (
  <Accordion.Item value={work.title}>
    <Accordion.Header>
      <Accordion.Trigger className="group flex w-full cursor-pointer items-center gap-4 py-5 text-left outline-0 transition-colors duration-300 hover:text-(--pf-accent) focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white data-panel-open:text-(--pf-accent) @3xl/page:gap-8">
        <span className="w-6 text-xs font-bold tabular-nums opacity-70">
          {String(index + 1).padStart(2, "0")}
        </span>
        <span className="min-w-0 flex-1 text-[clamp(2rem,6cqw,5.5rem)] leading-[1.05] tracking-tighter italic [font-family:'Playfair_Display',Georgia,serif]">
          {work.title}
        </span>
        <span className="hidden w-52 text-xs font-bold tracking-wider uppercase opacity-70 @3xl/page:block">
          {kindLabel(work.kind)}
        </span>
        <PixelBloom
          bloom={work.bloom}
          className="h-10 transition-[clip-path] duration-400 ease-[steps(8)] [clip-path:inset(72%_0_0_0)] group-hover:[clip-path:inset(0)] group-focus-visible:[clip-path:inset(0)] group-data-panel-open:[clip-path:inset(0)] motion-reduce:transition-none"
        />
      </Accordion.Trigger>
    </Accordion.Header>
    <Accordion.Panel className="group h-(--accordion-panel-height) overflow-hidden transition-[height] duration-400 ease-[cubic-bezier(0.22,1,0.36,1)] data-ending-style:h-0 data-starting-style:h-0 motion-reduce:transition-none">
      <div className="grid gap-6 pb-10 @3xl/page:grid-cols-2 @3xl/page:pl-14">
        <div className="max-w-md text-sm leading-relaxed">
          <p>{work.note}</p>
          <p className="mt-3 text-xs font-bold tracking-wider uppercase opacity-70">
            {`For ${work.client}, ${work.year}`}
          </p>
        </div>
        <FlowerBed work={work} />
      </div>
    </Accordion.Panel>
  </Accordion.Item>
);

interface OwnProps {
  filter: WorkFilter;
  onFilterChange: (filter: WorkFilter) => void;
  works: Work[];
}

type WorksProps = Omit<ComponentProps<"section">, keyof OwnProps> & OwnProps;

export const Works = ({ className, filter, onFilterChange, works, ...props }: WorksProps) => {
  const reduced = useReducedMotion() ?? false;
  const shown = works.filter((work) => filter === "all" || work.kind === filter);

  return (
    <section
      data-slot="works"
      aria-labelledby="works-heading"
      className={cn("px-6 py-24 @3xl/page:px-12", className)}
      {...props}
    >
      <div className="mb-10 flex flex-wrap items-center justify-between gap-x-12 gap-y-6">
        <h2 id="works-heading" className="text-sm font-bold tracking-widest">
          WORKS
        </h2>
        <ToggleGroup
          aria-label="Filter works"
          value={[filter]}
          onValueChange={(value) => {
            const next = workKinds.find((kind) => value.includes(kind.value));
            onFilterChange(next?.value ?? "all");
          }}
          className="flex flex-wrap gap-x-6 gap-y-2 text-xs font-bold tracking-wider uppercase"
        >
          {workKinds.map(({ label, value }) => (
            <Toggle
              key={value}
              value={value}
              className="cursor-pointer border-b-2 border-transparent py-1 uppercase opacity-70 outline-0 transition-colors hover:text-(--pf-accent) focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white data-pressed:border-(--pf-accent) data-pressed:text-(--pf-accent) data-pressed:opacity-100"
            >
              {label}
            </Toggle>
          ))}
        </ToggleGroup>
      </div>
      <Accordion.Root>
        <AnimatePresence initial={false} mode="popLayout">
          {shown.map((work, index) => (
            <motion.div
              key={work.title}
              layout={reduced ? false : "position"}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ bounce: 0, duration: 0.45, type: "spring" }}
              className="border-t border-white/20 last:border-b"
            >
              <WorkRow index={index} work={work} />
            </motion.div>
          ))}
        </AnimatePresence>
      </Accordion.Root>
    </section>
  );
};
