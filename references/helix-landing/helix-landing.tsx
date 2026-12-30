"use client";

import { useRef, useState } from "react";
import type { ComponentProps } from "react";
import { cn } from "cn";
import { motion, useReducedMotion } from "motion/react";

import { defaultCopy } from "./content";
import type { HelixCopy } from "./content";
import { pairLabel } from "./helix";
import type { PairReading } from "./helix";
import { LabView } from "./lab-view";
import { LandingView } from "./landing-view";
import { LetterHelix } from "./letter-helix";
import type { LetterHelixActions } from "./letter-helix";

export type HelixView = "lab" | "landing";

const FONTS =
  "https://fonts.googleapis.com/css2?family=Inter:ital,wght@0,400;0,500;1,400&display=swap";

const SLIDE = { duration: 1, ease: [0.85, 0, 0.15, 1] } as const;

const theme = (ink: string, paper: string) => ({ "--helix-ink": ink, "--helix-paper": paper });

const statusLine = (reading: PairReading | null, idle: string) =>
  reading === null
    ? idle
    : `Status: ${reading.status} ${pairLabel(reading.pair)} ${reading.left}–${reading.right}`;

interface OwnProps {
  copy?: HelixCopy;
  headline?: string;
  helix?: Omit<ComponentProps<typeof LetterHelix>, "actionsRef" | "hostRef" | "ink" | "paper">;
  ink?: string;
  onViewChange?: (view: HelixView) => void;
  paper?: string;
  view?: HelixView;
}

type HelixLandingProps = Omit<ComponentProps<"main">, keyof OwnProps> & OwnProps;

export const HelixLanding = ({
  className,
  copy = defaultCopy,
  headline = "Rewriting / the / architecture / of life",
  helix,
  ink = "#000000",
  onViewChange,
  paper = "#ffffff",
  style,
  view: initialView = "landing",
  ...props
}: HelixLandingProps) => {
  const host = useRef<HTMLElement>(null);
  const strand = useRef<LetterHelixActions>(null);
  const [view, setView] = useState(initialView);
  const [reading, setReading] = useState<PairReading | null>(null);
  const reduced = useReducedMotion() ?? false;
  const inLab = view === "lab";

  const show = (next: HelixView) => {
    setView(next);
    strand.current?.kick(next === "lab" ? 9 : -9);
    onViewChange?.(next);
    const target = next === "lab" ? "helix-exit" : "helix-enter";
    setTimeout(
      () =>
        host.current
          ?.querySelector<HTMLElement>(`[data-slot=${target}]`)
          ?.focus({ preventScroll: true }),
      reduced ? 50 : 500,
    );
  };

  return (
    <main
      data-slot="helix-landing"
      className={cn(
        "@container/page relative h-dvh min-h-120 w-full overflow-hidden bg-(--helix-paper) text-(--helix-ink) [font-family:'Helvetica_Neue',Inter,Helvetica,Arial,sans-serif]",
        className,
      )}
      style={{ ...theme(ink, paper), ...style }}
      {...props}
      ref={host}
      data-scrolls={inLab ? "" : undefined}
    >
      <link rel="stylesheet" href={FONTS} precedence="default" />
      <LetterHelix
        align={inLab ? 0.75 : 0.5}
        narrowAlign={inLab ? 0.94 : 0.7}
        {...helix}
        actionsRef={strand}
        hostRef={host}
        ink={ink}
        paper={paper}
        onRead={setReading}
      />
      <motion.div
        className="absolute inset-0"
        initial={false}
        inert={inLab}
        animate={{ visibility: inLab ? "hidden" : "visible", y: inLab ? "-100%" : "0%" }}
        transition={
          reduced
            ? { duration: 0 }
            : { ...SLIDE, visibility: { delay: inLab ? 1 : 0, duration: 0 } }
        }
      >
        <LandingView
          copy={copy}
          headline={headline}
          status={statusLine(reading, copy.status)}
          onEnter={() => {
            show("lab");
          }}
        />
      </motion.div>
      <motion.div
        className="absolute inset-0"
        initial={false}
        inert={!inLab}
        animate={{ opacity: inLab ? 1 : 0, visibility: inLab ? "visible" : "hidden" }}
        transition={
          reduced
            ? { duration: 0 }
            : {
                delay: inLab ? 0.35 : 0,
                duration: inLab ? 0.9 : 0.3,
                visibility: { delay: inLab ? 0 : 0.3, duration: 0 },
              }
        }
      >
        <LabView
          copy={copy}
          onExit={() => {
            show("landing");
          }}
          onScrollBy={(pixels) => strand.current?.scrollBy(pixels)}
          onWrite={(motif) => strand.current?.write(motif)}
        />
      </motion.div>
    </main>
  );
};
