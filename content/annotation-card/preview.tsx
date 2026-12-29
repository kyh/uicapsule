"use client";

import { useRef, useState } from "react";
import type { RefObject } from "react";
import { motion, useReducedMotion } from "motion/react";

import { AnnotationCard } from "./annotation-card";
import type { AnnotationCardActions, AnnotationKind } from "./annotation-card";
import { MockSurface } from "./mock-surface";
import type { SurfaceFixes } from "./mock-surface";
import { useTour } from "./use-tour";

export const controls = {
  severity: {
    default: "bug",
    group: "Note",
    label: "Severity",
    options: [
      { label: "Bug", value: "bug" },
      { label: "Warning", value: "warning" },
      { label: "Idea", value: "idea" },
      { label: "Resolved", value: "resolved" },
    ],
    type: "select",
  },
  title: { default: "Mobile viewport overflow", group: "Note", label: "Title", type: "text" },
  excerpt: {
    default:
      "The navigation drawer causes horizontal scroll on small phones when the keyboard is active. Needs immediate fix before the sprint release on Friday.",
    group: "Note",
    label: "Excerpt",
    type: "text",
  },
  author: { default: "Marlo K.", group: "Note", label: "Author", type: "text" },
  size: {
    default: 410,
    group: "Look",
    label: "Card width",
    max: 480,
    min: 300,
    step: 10,
    type: "number",
  },
  glow: { default: 0.6, group: "Look", label: "Light", max: 1, min: 0, step: 0.05, type: "number" },
  background: { default: "#050210", group: "Look", label: "Background", type: "color" },
  unfoldTime: {
    default: 0.6,
    group: "Motion",
    label: "Unfold (s)",
    max: 1.6,
    min: 0.25,
    step: 0.05,
    type: "number",
  },
  bounce: {
    default: 0.12,
    group: "Motion",
    label: "Bounce",
    max: 0.5,
    min: 0,
    step: 0.02,
    type: "number",
  },
  holdTime: {
    default: 1.1,
    group: "Motion",
    label: "Hold (s)",
    max: 3,
    min: 0.4,
    step: 0.1,
    type: "number",
  },
  pulse: { default: true, group: "Demo", label: "Pin pulse", type: "boolean" },
  autoplay: { default: true, group: "Demo", label: "Autoplay", type: "boolean" },
} as const;

interface PreviewProps {
  severity: (typeof controls.severity.options)[number]["value"];
  title: string;
  excerpt: string;
  author: string;
  size: number;
  glow: number;
  background: string;
  unfoldTime: number;
  bounce: number;
  holdTime: number;
  pulse: boolean;
  autoplay: boolean;
}

const REPLY = "On it. Clamping the drawer width.";
const BROKEN: SurfaceFixes = { covered: false, muddy: false, overflow: false };

const BUG_REPLIES = [
  { author: "Ines R.", id: "ines", text: "Same at 360px wide. It is the drawer, not the page." },
];

const WARNING_REPLIES = [{ author: "Teo B.", id: "teo", text: "Lift it by the keyboard inset?" }];
const IDEA_REPLIES = [{ author: "Marlo K.", id: "marlo", text: "Looks great in the new engine." }];

interface SceneProps extends Omit<PreviewProps, "autoplay" | "background"> {
  defaultOpen: boolean;
  tourRef: RefObject<Record<"bug" | "idea" | "warning", AnnotationCardActions | null>>;
}

const Scene = ({
  severity,
  title,
  excerpt,
  author,
  size,
  glow,
  unfoldTime,
  bounce,
  holdTime,
  pulse,
  defaultOpen,
  tourRef,
}: SceneProps) => {
  const isResolved = severity === "resolved";
  const firstKind: AnnotationKind = isResolved ? "bug" : severity;
  const [fixes, setFixes] = useState<SurfaceFixes>({ ...BROKEN, overflow: isResolved });
  const shared = { bounce, glow, holdTime, pulse, size, unfoldTime };

  return (
    <MockSurface className="md:me-[25em]" fixDelay={1} fixes={fixes}>
      <AnnotationCard
        {...shared}
        actionsRef={(actions) => {
          tourRef.current.idea = actions;
        }}
        author="Elia P."
        date="Oct 12, 2023"
        kind="idea"
        replies={IDEA_REPLIES}
        title="Gradient interpolation"
        x={60}
        y={13}
        onResolvedChange={(muddy) => {
          setFixes((current) => ({ ...current, muddy }));
        }}
      >
        Mix the banner in LCH instead of RGB. The hues then travel around the wheel, not through the
        middle of it, so the muddy gray zone between violet and cyan is gone.
      </AnnotationCard>
      <AnnotationCard
        {...shared}
        actionsRef={(actions) => {
          tourRef.current.warning = actions;
        }}
        author="Jamila L."
        date="Oct 09, 2023"
        kind="warning"
        replies={WARNING_REPLIES}
        title="Button under the keyboard"
        x={71}
        y={65.5}
        onResolvedChange={(covered) => {
          setFixes((current) => ({ ...current, covered }));
        }}
      >
        The primary action sits half behind the keyboard while the search field has focus, so people
        have to close the keyboard before they can tap it. Keep it above the inset.
      </AnnotationCard>
      <AnnotationCard
        {...shared}
        actionsRef={(actions) => {
          tourRef.current.bug = actions;
        }}
        author={author}
        date="Oct 11, 2023"
        defaultOpen={defaultOpen}
        defaultResolved={isResolved}
        kind={firstKind}
        replies={BUG_REPLIES}
        title={title}
        x={102}
        y={24}
        onResolvedChange={(overflow) => {
          setFixes((current) => ({ ...current, overflow }));
        }}
      >
        {excerpt}
      </AnnotationCard>
    </MockSurface>
  );
};

const Preview = ({
  severity = controls.severity.default,
  title = controls.title.default,
  excerpt = controls.excerpt.default,
  author = controls.author.default,
  size = controls.size.default,
  glow = controls.glow.default,
  background = controls.background.default,
  unfoldTime = controls.unfoldTime.default,
  bounce = controls.bounce.default,
  holdTime = controls.holdTime.default,
  pulse = controls.pulse.default,
  autoplay = controls.autoplay.default,
}: Partial<PreviewProps>) => {
  const reduced = useReducedMotion() ?? false;
  const isTouring = autoplay && !reduced;
  const scene = `${severity}-${isTouring}`;
  const [round, setRound] = useState(0);

  const cards = useRef<Record<"bug" | "idea" | "warning", AnnotationCardActions | null>>({
    bug: null,
    idea: null,
    warning: null,
  });

  const act = (
    name: "bug" | "idea" | "warning",
    wait: number,
    run: (actions: AnnotationCardActions) => void,
  ) => ({
    run: () => {
      const actions = cards.current[name];

      if (actions) {
        run(actions);
      }
    },
    wait,
  });

  const held = holdTime * 1000 + 700 + unfoldTime * 1000;

  const steps = [
    act("bug", 250, ({ open }) => {
      open();
    }),
    act("bug", 1800 + unfoldTime * 1000, ({ expand }) => {
      expand(true);
    }),
    ...Array.from(REPLY, (_, index) =>
      act("bug", index === 0 ? 900 : 28, ({ type }) => {
        type(REPLY.slice(0, index + 1));
      }),
    ),
    act("bug", 350, ({ send }) => {
      send();
    }),
    act("bug", 1100, ({ press }) => {
      press();
    }),
    act("warning", held + 1300, ({ open }) => {
      open();
    }),
    act("warning", 1500 + unfoldTime * 1000, ({ press }) => {
      press();
    }),
    act("idea", held + 1300, ({ open }) => {
      open();
    }),
    act("idea", 1500 + unfoldTime * 1000, ({ press }) => {
      press();
    }),
    { run: () => null, wait: held + 2400 },
  ];

  const tour = useTour({
    enabled: isTouring,
    onRestart: () => {
      setRound((value) => value + 1);
    },
    resetKey: scene,
    onYield: () => {
      cards.current.bug?.release();
      cards.current.idea?.release();
      cards.current.warning?.release();
    },
    steps,
  });

  return (
    <main
      className="flex h-dvh items-center justify-center overflow-clip"
      style={{ background }}
      {...tour}
    >
      <motion.div
        key={`${round}-${scene}`}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.3 }}
      >
        <Scene
          author={author}
          bounce={bounce}
          defaultOpen={!isTouring}
          excerpt={excerpt}
          glow={glow}
          holdTime={holdTime}
          pulse={pulse}
          severity={severity}
          size={size}
          title={title}
          tourRef={cards}
          unfoldTime={unfoldTime}
        />
      </motion.div>
    </main>
  );
};

export default Preview;
