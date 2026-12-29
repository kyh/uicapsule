"use client";

import type { ComponentProps, ReactNode } from "react";
import { cn } from "cn";
import type { KilnReading, KilnWork } from "./kiln-content";
import { SignGlyph } from "./sign-glyph";
import { Throwable } from "./throwable";
import type { Point } from "./throwable";

export interface Thrower {
  aim: () => Point;
  cue: { count: number; workId: string } | null;
  heldId: string | null;
  layer: HTMLElement | null;
  onThrow: (work: KilnWork, point: Point) => void;
}

const cueFor = ({ cue }: Thrower, work: KilnWork) => (cue?.workId === work.id ? cue.count : 0);

interface DataBlockProps {
  label: string;
}

export const DataBlock = ({
  children,
  className,
  label,
  ...props
}: DataBlockProps & Omit<ComponentProps<"section">, keyof DataBlockProps>) => (
  <section data-slot="data-block" className={className} {...props}>
    <h2 className="mb-2 border-b border-(--kiln-line) pb-1 text-[10px] tracking-[0.1em] text-(--kiln-meta) uppercase lg:text-[9px]">
      {label}
    </h2>
    {children}
  </section>
);

const Value = ({ children }: { children: ReactNode }) => (
  <p className="text-xs leading-[1.6] tracking-wider text-(--kiln-main) lg:text-[11px]">
    {children}
  </p>
);

interface MethodologyPanelProps {
  method: string;
  readings: readonly KilnReading[];
  thrower: Thrower;
  works: readonly KilnWork[];
}

export const MethodologyPanel = ({ method, readings, thrower, works }: MethodologyPanelProps) => (
  <DataBlock label="Methodology">
    <Value>{method}</Value>
    <ul className="mt-4 grid gap-4">
      {readings.map((reading) => {
        const work = works.find(({ id }) => id === reading.workId);

        return work ? (
          <li key={reading.kind} className="flex">
            <Throwable
              aim={thrower.aim}
              className={cn(
                "group block w-full cursor-grab border border-(--kiln-line) p-3 text-left transition-colors duration-300 hover:bg-white/[0.03] active:cursor-grabbing",
                thrower.heldId === work.id && "border-(--kiln-halo)",
              )}
              cue={cueFor(thrower, work)}
              layer={thrower.layer}
              onLand={(point) => {
                thrower.onThrow(work, point);
              }}
            >
              <span className="mb-1 flex items-center justify-between font-(family-name:--kiln-display) text-lg leading-tight text-(--kiln-bright) italic lg:text-base">
                {reading.kind}
                <SignGlyph
                  className={cn(
                    "size-3.5 text-(--kiln-meta) transition-colors duration-300 group-hover:text-(--kiln-halo)",
                    thrower.heldId === work.id && "text-(--kiln-halo)",
                  )}
                  mark={work.mark}
                />
              </span>
              <span className="block text-[11px] leading-[1.4] text-(--kiln-meta) lg:text-[9px]">
                {reading.body}
              </span>
              <span className="sr-only">{`Throw the ${work.client} mark on the fire`}</span>
            </Throwable>
          </li>
        ) : null;
      })}
    </ul>
  </DataBlock>
);

interface ArchivePanelProps {
  thrower: Thrower;
  works: readonly KilnWork[];
}

export const ArchivePanel = ({ thrower, works }: ArchivePanelProps) => (
  <DataBlock label={`Archive, ${works.length} marks fired`}>
    <ul>
      {works.map((work) => (
        <li key={work.id} className="flex border-b border-(--kiln-line)">
          <Throwable
            aim={thrower.aim}
            className="group flex w-full cursor-grab items-center gap-3 border border-transparent px-1 py-2.5 text-left transition-colors duration-300 hover:bg-white/[0.03] active:cursor-grabbing"
            cue={cueFor(thrower, work)}
            layer={thrower.layer}
            onLand={(point) => {
              thrower.onThrow(work, point);
            }}
          >
            <SignGlyph
              className={cn(
                "size-5 text-(--kiln-meta) transition-colors duration-300 group-hover:text-(--kiln-halo)",
                thrower.heldId === work.id && "text-(--kiln-halo)",
              )}
              mark={work.mark}
            />
            <span className="min-w-0 flex-1">
              <span className="block truncate font-(family-name:--kiln-display) text-lg leading-tight text-(--kiln-bright) italic lg:text-base">
                {work.client}
              </span>
              <span className="mt-0.5 flex justify-between text-[11px] text-(--kiln-meta) lg:text-[9px]">
                <span>{work.kind}</span>
                <span className="tabular-nums">{work.year}</span>
              </span>
            </span>
            <span className="sr-only">Throw this mark on the fire</span>
          </Throwable>
        </li>
      ))}
    </ul>
  </DataBlock>
);
