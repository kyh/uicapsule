import { motion, useTransform } from "motion/react";
import type { MotionValue } from "motion/react";
import type { ReactNode } from "react";

import { SEVERITY } from "./severity";
import type { AnnotationKind } from "./severity";

const FEATHER = 7;

interface DrainProps {
  progress: MotionValue<number>;
  before: ReactNode;
  after: ReactNode;
  className?: string;
}

const Drain = ({ progress, before, after, className }: DrainProps) => {
  const front = useTransform(progress, [0, 1], [-FEATHER, 100 + FEATHER]);

  const lit = useTransform(
    front,
    (at) => `linear-gradient(90deg, #000 ${at - FEATHER}%, transparent ${at + FEATHER}%)`,
  );

  const unlit = useTransform(
    front,
    (at) => `linear-gradient(90deg, transparent ${at - FEATHER}%, #000 ${at + FEATHER}%)`,
  );

  return (
    <>
      <motion.span className={className} style={{ maskImage: unlit }}>
        {before}
      </motion.span>
      <motion.span className={className} style={{ maskImage: lit }}>
        {after}
      </motion.span>
    </>
  );
};

const Beam = ({ light, strength }: { light: string; strength: number }) => (
  <>
    <span className="absolute inset-x-0 top-0 h-[0.375em]" style={{ background: light }} />
    <span
      className="absolute inset-x-0 top-0 h-[2.5em] blur-[1.5em]"
      style={{ background: light, opacity: strength }}
    />
  </>
);

interface CardLightProps {
  kind: AnnotationKind;
  progress: MotionValue<number>;
  strength: number;
}

export const CardLight = ({ kind, progress, strength }: CardLightProps) => {
  const left = useTransform(progress, (value) => `${value * 100}%`);
  const spark = useTransform(progress, [0, 0.04, 0.94, 1], [0, 1, 1, 0]);

  return (
    <div
      aria-hidden
      data-slot="annotation-card-light"
      className="pointer-events-none absolute inset-x-0 top-0 h-[8em]"
    >
      <Drain
        className="absolute inset-0"
        progress={progress}
        before={<Beam light={SEVERITY[kind].light} strength={strength} />}
        after={<Beam light={SEVERITY.resolved.light} strength={strength} />}
      />
      <motion.div className="absolute inset-y-0 w-0" style={{ left, opacity: spark }}>
        <div className="absolute -top-[0.25em] -left-[3em] h-[0.875em] w-[6em] rounded-full bg-[radial-gradient(closest-side,#fff,rgba(209,250,229,0.75)_35%,transparent)]" />
        <div className="absolute -top-[2.5em] -left-[4em] h-[5em] w-[8em] rounded-full bg-[radial-gradient(closest-side,rgba(167,243,208,0.5),transparent)]" />
      </motion.div>
    </div>
  );
};

interface AvatarProps {
  initials: string;
  light: string;
  resolvedBy?: MotionValue<number>;
}

export const Avatar = ({ initials, light, resolvedBy }: AvatarProps) => (
  <span
    aria-hidden
    className="relative flex size-[2.4em] shrink-0 items-center justify-center overflow-hidden rounded-full text-[0.625em] font-semibold text-white"
    style={{ background: resolvedBy ? undefined : light }}
  >
    {resolvedBy && (
      <Drain
        className="absolute inset-0"
        progress={resolvedBy}
        before={<span className="absolute inset-0" style={{ background: light }} />}
        after={
          <span className="absolute inset-0" style={{ background: SEVERITY.resolved.light }} />
        }
      />
    )}
    <span className="relative">{initials}</span>
  </span>
);
