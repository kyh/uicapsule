"use client";

import { useEffect, useRef } from "react";
import { useReducedMotion } from "motion/react";

import { ScratchGiftCard } from "./scratch-gift-card";
import type { ScratchGiftCardProps } from "./scratch-gift-card";
import type { ScratchPanelActions } from "./scratch-panel";

export const controls = {
  title: { default: "Gift Card", group: "Card", label: "Title", type: "text" },
  tagline: {
    default: "For everything at Oddment.",
    group: "Card",
    label: "Tagline",
    type: "text",
  },
  code: { default: "DEMO-0000-FAKE", group: "Card", label: "Code", type: "text" },
  accent: { default: "#2563eb", group: "Card", label: "Accent", type: "color" },
  background: { default: "#f5f5f7", group: "Card", label: "Background", type: "color" },
  foil: { default: "#d1d1d6", group: "Foil", label: "Foil", type: "color" },
  foilLabel: {
    default: "Gently scratch to reveal code",
    group: "Foil",
    label: "Label",
    type: "text",
  },
  brushSize: {
    default: 24,
    group: "Scratch",
    label: "Scratch width",
    max: 56,
    min: 12,
    step: 1,
    type: "number",
  },
  threshold: {
    default: 0.45,
    group: "Scratch",
    label: "Reveal at",
    max: 0.8,
    min: 0.1,
    step: 0.05,
    type: "number",
  },
  crumbs: {
    default: 1,
    group: "Scratch",
    label: "Foil crumbs",
    max: 3,
    min: 0,
    step: 0.1,
    type: "number",
  },
  coin: { default: true, group: "Scratch", label: "Coin", type: "boolean" },
  autoplay: { default: true, group: "Demo", label: "Scratch by itself", type: "boolean" },
  freshCard: { default: 0, group: "Demo", label: "New card", type: "action" },
} as const;

interface PreviewProps {
  accent: string;
  autoplay: boolean;
  background: string;
  brushSize: number;
  code: string;
  coin: boolean;
  crumbs: number;
  foil: string;
  foilLabel: string;
  freshCard: number;
  tagline: string;
  threshold: number;
  title: string;
}

const START_MS = 1300;
const SWEEP_MS = 4200;
const HOLD_MS = 6800;
const IDLE_MS = 9000;

const DemoCard = ({ autoplay, ...props }: ScratchGiftCardProps & { autoplay: boolean }) => {
  const reduced = useReducedMotion() === true;
  const stageRef = useRef<HTMLDivElement>(null);
  const actionsRef = useRef<ScratchPanelActions>(null);

  useEffect(() => {
    const stage = stageRef.current;

    if (!stage || !autoplay || reduced) {
      return () => null;
    }

    let timer: ReturnType<typeof setTimeout>;

    const play = () => {
      timer = setTimeout(() => {
        actionsRef.current?.reveal(SWEEP_MS);
        timer = setTimeout(() => {
          actionsRef.current?.reset();
          play();
        }, HOLD_MS);
      }, START_MS);
    };

    const yieldToUser = () => {
      clearTimeout(timer);
      actionsRef.current?.cancel();
      timer = setTimeout(() => {
        actionsRef.current?.reset();
        play();
      }, IDLE_MS);
    };

    const events = ["pointerdown", "pointermove", "keydown", "focusin"] as const;

    play();

    for (const name of events) {
      stage.addEventListener(name, yieldToUser, true);
    }

    return () => {
      clearTimeout(timer);

      for (const name of events) {
        stage.removeEventListener(name, yieldToUser, true);
      }
    };
  }, [autoplay, reduced]);

  return (
    <div className="flex w-full justify-center" ref={stageRef}>
      <ScratchGiftCard actionsRef={actionsRef} {...props} />
    </div>
  );
};

const Preview = ({
  accent = controls.accent.default,
  autoplay = controls.autoplay.default,
  background = controls.background.default,
  brushSize = controls.brushSize.default,
  code = controls.code.default,
  coin = controls.coin.default,
  crumbs = controls.crumbs.default,
  foil = controls.foil.default,
  foilLabel = controls.foilLabel.default,
  freshCard = controls.freshCard.default,
  tagline = controls.tagline.default,
  threshold = controls.threshold.default,
  title = controls.title.default,
}: Partial<PreviewProps>) => (
  <main
    className="flex h-dvh items-center justify-center overflow-hidden p-4 font-[Inter,ui-sans-serif,system-ui,sans-serif]"
    style={{ backgroundColor: background }}
  >
    <link
      href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap"
      precedence="default"
      rel="stylesheet"
    />
    <DemoCard
      accent={accent}
      autoplay={autoplay}
      brushSize={brushSize}
      code={code}
      coin={coin}
      crumbs={crumbs}
      foil={foil}
      foilLabel={foilLabel}
      key={freshCard}
      tagline={tagline}
      threshold={threshold}
      title={title}
    />
  </main>
);

export default Preview;
