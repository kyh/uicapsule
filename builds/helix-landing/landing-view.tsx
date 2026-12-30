"use client";

import type { ComponentProps } from "react";
import { Button } from "@base-ui/react/button";
import { cn } from "cn";

import type { HelixCopy } from "./content";

export const RING =
  "outline-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-(--helix-ink)";

export const HALO =
  "[text-shadow:0_0_2px_var(--helix-paper),0_0_3px_var(--helix-paper),0_0_4px_var(--helix-paper),0_0_5px_var(--helix-paper),0_0_8px_var(--helix-paper),0_0_12px_var(--helix-paper)] @3xl/page:[text-shadow:none]";

const lines = (headline: string) =>
  headline
    .split("/")
    .map((line) => line.trim())
    .filter((line) => line !== "");

interface OwnProps {
  copy: HelixCopy;
  headline: string;
  onEnter: () => void;
  status: string;
}

type LandingViewProps = Omit<ComponentProps<"section">, keyof OwnProps> & OwnProps;

export const LandingView = ({
  className,
  copy,
  headline,
  onEnter,
  status,
  ...props
}: LandingViewProps) => (
  <section
    data-slot="helix-landing-view"
    aria-label="Introduction"
    className={cn(
      "absolute inset-0 flex touch-none flex-col justify-between p-6 uppercase @3xl/page:p-12",
      className,
    )}
    {...props}
  >
    <header className="flex justify-between gap-4 text-[0.625rem] leading-tight tracking-[0.1em] tabular-nums @3xl/page:text-[0.8rem]">
      <p>{copy.protocol}</p>
      <p className="hidden min-w-[13em] whitespace-nowrap @md/page:block">{status}</p>
      <p>{copy.established}</p>
    </header>
    <div className="max-w-150 [filter:drop-shadow(0_0_2px_var(--helix-paper))_drop-shadow(0_0_2px_var(--helix-paper))_drop-shadow(0_0_3px_var(--helix-paper))] @3xl/page:[filter:none]">
      <h1 className="mb-6 text-[2.5rem] leading-[0.85] font-medium tracking-[-0.02em] @3xl/page:mb-8 @3xl/page:text-[4rem]">
        {lines(headline).map((line) => (
          <span key={line} className="block">
            {line}
          </span>
        ))}
      </h1>
      <p className="max-w-[40ch] text-sm [text-wrap:wrap] leading-[1.4] @3xl/page:text-[1.1rem]">
        {copy.mission}
      </p>
    </div>
    <div className="flex justify-end">
      <Button
        data-slot="helix-enter"
        onClick={onEnter}
        className={cn(
          "cursor-pointer text-right text-[clamp(3rem,8cqw,9rem)] leading-[0.8] uppercase transition-opacity duration-300 [font-family:Helvetica,Arial,sans-serif] hover:opacity-50",
          RING,
        )}
      >
        <span className="mb-2 block text-base">{copy.enter.eyebrow}</span>
        {copy.enter.label}
      </Button>
    </div>
  </section>
);
