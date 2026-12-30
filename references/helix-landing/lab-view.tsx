"use client";

import { useRef } from "react";
import type { ComponentProps } from "react";
import { Button } from "@base-ui/react/button";
import { Toggle } from "@base-ui/react/toggle";
import { cn } from "cn";

import type { HelixCopy, Offering } from "./content";
import { Inquiry } from "./inquiry";
import { HALO, RING } from "./landing-view";

const Lines = ({ text }: { text: string[] }) =>
  text.map((line) => (
    <span key={line} className="block">
      {line}
    </span>
  ));

const OfferingItem = ({
  offering,
  onWrite,
}: {
  offering: Offering;
  onWrite: (motif: string) => void;
}) => (
  <li className="mb-16 grid grid-cols-[4rem_1fr] text-[1rem] @3xl/page:grid-cols-[80px_1fr] @3xl/page:text-[1.1rem]">
    <p className="text-base">{offering.id}</p>
    <div>
      <h3 className="mb-2 italic">{offering.title}</h3>
      <p className="mb-4 max-w-[40ch]">{offering.summary}</p>
      <ul className="mt-4 text-base">
        {offering.features.map(({ label, motif }) => (
          <li key={label}>
            <Toggle
              onPressedChange={(pressed) => {
                onWrite(pressed ? motif : "ATCGATCGATCGATCG");
              }}
              className={cn(
                "group relative cursor-pointer py-0.5 pl-6 text-left uppercase decoration-1 underline-offset-4 hover:underline",
                RING,
              )}
            >
              <span
                aria-hidden="true"
                className="absolute left-0 transition-transform duration-300 group-data-pressed:rotate-45 motion-reduce:transition-none"
              >
                +
              </span>
              <span className="box-decoration-clone transition-colors duration-200 group-data-pressed:bg-(--helix-ink) group-data-pressed:text-(--helix-paper) group-data-pressed:[text-shadow:none]">
                {label}
              </span>
            </Toggle>
          </li>
        ))}
      </ul>
    </div>
  </li>
);

interface OwnProps {
  copy: HelixCopy;
  onExit: () => void;
  onScrollBy: (pixels: number) => void;
  onWrite: (motif: string) => void;
}

type LabViewProps = Omit<ComponentProps<"section">, keyof OwnProps> & OwnProps;

export const LabView = ({
  className,
  copy,
  onExit,
  onScrollBy,
  onWrite,
  ...props
}: LabViewProps) => {
  const last = useRef(0);

  return (
    <section
      data-slot="helix-lab-view"
      aria-label="Lab"
      className={cn(HALO, "absolute inset-0 touch-pan-y overflow-y-auto uppercase", className)}
      {...props}
      onScroll={(event) => {
        const { scrollTop } = event.currentTarget;
        onScrollBy((scrollTop - last.current) * 0.35);
        last.current = scrollTop;
      }}
    >
      <div className="relative mx-auto max-w-400 p-6 @3xl/page:p-8">
        <div className="sticky top-6 z-10 flex h-0 justify-end @3xl/page:top-8">
          <Button
            data-slot="helix-exit"
            onClick={onExit}
            className={cn(
              "h-fit cursor-pointer bg-(--helix-paper) text-[0.8rem] leading-tight tracking-[0.1em] uppercase transition-opacity duration-300 hover:opacity-50",
              RING,
            )}
          >
            — Exit lab
          </Button>
        </div>
        <header className="mb-[15vh]">
          <h2 className="[text-shadow:none] text-[18cqw] leading-[0.9] font-medium tracking-[-0.04em] @3xl/page:text-[12cqw]">
            <Lines text={copy.labTitle} />
          </h2>
          <div className="mt-8 flex gap-8 text-[0.9rem] @3xl/page:text-[1.5rem]">
            <p>
              <Lines text={[copy.established, copy.place]} />
            </p>
            <p>
              <Lines text={copy.practice} />
            </p>
          </div>
        </header>
        <div className="mb-[10vh] grid gap-10 @3xl/page:grid-cols-[1fr_2fr] @3xl/page:gap-16">
          <h2 className="[text-shadow:none] text-[2.25rem] leading-[0.9] @3xl/page:sticky @3xl/page:top-8 @3xl/page:self-start @3xl/page:text-[3rem]">
            <Lines text={copy.offeringsLabel} />
          </h2>
          <ul>
            {copy.offerings.map((offering) => (
              <OfferingItem key={offering.id} offering={offering} onWrite={onWrite} />
            ))}
          </ul>
        </div>
        <footer className="mt-[20vh] grid gap-10 pb-20 @3xl/page:grid-cols-2 @3xl/page:gap-8">
          <div>
            <p className="mb-8 text-[3rem] leading-[0.8] font-medium @3xl/page:text-[4rem]">
              <Lines text={copy.question} />
            </p>
            <Inquiry
              label={copy.cta}
              onSend={() => {
                onWrite("GATTACAGATTACAGATTACA");
              }}
            />
          </div>
          <p className="max-w-[60ch] text-[0.85rem]">
            <span className="box-decoration-clone bg-(--helix-paper)">{copy.address}</span>
          </p>
        </footer>
      </div>
    </section>
  );
};
