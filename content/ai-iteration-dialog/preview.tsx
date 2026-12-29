"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";

import { AiIterationDialog, OPENING } from "./ai-iteration-dialog";
import type { AiIterationDialogActions } from "./ai-iteration-dialog";
import { BLOG, DASHBOARD, LANDING, NOTES } from "./wireframe";

export const controls = {
  title: { default: "Design Iteration", group: "Copy", label: "Title", type: "text" },
  assistantName: { default: "Mockup AI", group: "Copy", label: "Assistant", type: "text" },
  placeholder: {
    default: "Ask follow-up or describe next iteration...",
    group: "Copy",
    label: "Placeholder",
    type: "text",
  },
  accent: { default: "#60a5fa", group: "Look", label: "Accent", type: "color" },
  surface: { default: "#050505", group: "Look", label: "Surface", type: "color" },
  radius: {
    default: 16,
    group: "Look",
    label: "Corner radius",
    max: 32,
    min: 0,
    step: 1,
    type: "number",
  },
  suggestionCount: {
    default: 4,
    group: "Look",
    label: "Suggestions",
    max: 4,
    min: 0,
    step: 1,
    type: "number",
  },
  buildDuration: {
    default: 2.4,
    group: "Timing",
    label: "Build (s)",
    max: 6,
    min: 0.6,
    step: 0.1,
    type: "number",
  },
  stepDuration: {
    default: 0.5,
    group: "Timing",
    label: "Plan step (s)",
    max: 1.5,
    min: 0.1,
    step: 0.05,
    type: "number",
  },
  wordDelay: {
    default: 55,
    group: "Timing",
    label: "Word delay (ms)",
    max: 160,
    min: 10,
    step: 5,
    type: "number",
  },
  start: {
    default: "dashboard",
    group: "Demo",
    label: "First version",
    options: [
      { label: "Dashboard", value: "dashboard" },
      { label: "Blog", value: "blog" },
      { label: "Notes", value: "notes" },
      { label: "Landing page", value: "landing" },
    ],
    type: "select",
  },
  autoplay: { default: true, group: "Demo", label: "Autoplay", type: "boolean" },
} as const;

interface PreviewProps {
  accent: string;
  assistantName: string;
  autoplay: boolean;
  buildDuration: number;
  placeholder: string;
  radius: number;
  start: "blog" | "dashboard" | "landing" | "notes";
  stepDuration: number;
  suggestionCount: number;
  surface: string;
  title: string;
  wordDelay: number;
}

const STARTS = {
  blog: BLOG,
  dashboard: DASHBOARD,
  landing: LANDING,
  notes: NOTES,
};

const TYPED = "Flip it, and fill the widgets with charts";

interface TourStep {
  afterIdleMs: number;
  run: (actions: AiIterationDialogActions) => void;
}

const TOUR: TourStep[] = [
  {
    afterIdleMs: 1000,
    run: ({ send }) => {
      send("Populate the empty widgets with some actual data charts.");
    },
  },
  {
    afterIdleMs: 1500,
    run: ({ send }) => {
      send("Make it a brutalist landing page. Remove the rounded corners and use stark borders.");
    },
  },
  {
    afterIdleMs: 1300,
    run: ({ select }) => {
      select(0);
    },
  },
  {
    afterIdleMs: 1100,
    run: ({ select }) => {
      select(1);
    },
  },
  ...Array.from(TYPED, (_, index) => ({
    afterIdleMs: index === 0 ? 900 : 34,
    run: ({ type }: AiIterationDialogActions) => {
      type(TYPED.slice(0, index + 1));
    },
  })),
  {
    afterIdleMs: 500,
    run: ({ send, type }) => {
      type("");
      send(TYPED);
    },
  },
  {
    afterIdleMs: 1500,
    run: ({ send }) => {
      send("Let me see the same thing in light mode.");
    },
  },
  {
    afterIdleMs: 1300,
    run: ({ select }) => {
      select(0);
    },
  },
  {
    afterIdleMs: 1100,
    run: ({ select }) => {
      select(4);
    },
  },
];

const TOUR_END = 2600;
const IDLE = 12_000;

const Preview = ({
  accent = controls.accent.default,
  assistantName = controls.assistantName.default,
  autoplay = controls.autoplay.default,
  buildDuration = controls.buildDuration.default,
  placeholder = controls.placeholder.default,
  radius = controls.radius.default,
  start = controls.start.default,
  stepDuration = controls.stepDuration.default,
  suggestionCount = controls.suggestionCount.default,
  surface = controls.surface.default,
  title = controls.title.default,
  wordDelay = controls.wordDelay.default,
}: Partial<PreviewProps>) => {
  const reduced = useReducedMotion() ?? false;
  const [round, setRound] = useState(0);
  const actionsRef = useRef<AiIterationDialogActions>(null);
  const touchedRef = useRef(0);

  useEffect(() => {
    if (!autoplay || reduced) {
      return () => null;
    }

    let step = 0;
    let readyAt = performance.now();
    let frame = 0;

    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);

      const actions = actionsRef.current;
      const touched = touchedRef.current;

      if (touched > 0) {
        if (now - touched > IDLE && actions?.isBusy() === false) {
          touchedRef.current = 0;
          step = 0;
          readyAt = now;
          setRound((value) => value + 1);
        }

        return;
      }

      if (actions === null || actions.isBusy()) {
        readyAt = now;

        return;
      }

      const next = TOUR[step];

      if (now - readyAt < (next?.afterIdleMs ?? TOUR_END)) {
        return;
      }

      step += 1;
      readyAt = now;

      if (next) {
        next.run(actions);
      } else {
        step = 0;
        setRound((value) => value + 1);
      }
    };

    frame = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(frame);
    };
  }, [autoplay, reduced]);

  const handleTouch = () => {
    touchedRef.current = performance.now();
  };

  return (
    <main
      className="relative h-dvh overflow-hidden bg-black"
      onKeyDownCapture={handleTouch}
      onPointerDownCapture={handleTouch}
      onWheelCapture={handleTouch}
    >
      <AnimatePresence initial={false} mode="wait">
        <motion.div
          key={`${round}-${start}`}
          initial={{ opacity: 0, scale: 0.97 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.97 }}
          transition={{ bounce: 0, type: "spring", visualDuration: 0.3 }}
          className="absolute inset-0 flex items-center justify-center p-2 sm:p-4"
        >
          <AiIterationDialog
            accent={accent}
            actionsRef={actionsRef}
            assistantName={assistantName}
            buildDuration={buildDuration}
            opening={{ ...OPENING, wireframe: STARTS[start] }}
            placeholder={placeholder}
            stepDuration={stepDuration}
            style={{ backgroundColor: surface, borderRadius: radius }}
            suggestionCount={suggestionCount}
            title={title}
            wordDelay={wordDelay}
            onClose={() => {
              setRound((value) => value + 1);
            }}
          />
        </motion.div>
      </AnimatePresence>
    </main>
  );
};

export default Preview;
