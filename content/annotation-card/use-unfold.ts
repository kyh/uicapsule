import { useCallback, useEffect, useRef } from "react";
import {
  animate,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useTransform,
} from "motion/react";

const PIN_EM = 1.75;
const STRIP_EM = 0.375;
const RADIUS_EM = 1;
const OVERSHOOT_EM = 5;

const lerp = (from: number, to: number, t: number) => from + (to - from) * t;
const clamp = (value: number) => Math.min(1, Math.max(0, value));

const SPREAD_END = 0.42;
const DROP_START = 0.34;

export interface UnfoldOptions {
  open: boolean;
  duration: number;
  bounce: number;
  onFolded: () => void;
}

export const useUnfold = ({ open, duration, bounce, onFolded }: UnfoldOptions) => {
  const reduced = useReducedMotion() ?? false;
  const pinRef = useRef<HTMLButtonElement>(null);
  const positionerRef = useRef<HTMLDivElement>(null);
  const observerRef = useRef<ResizeObserver>(null);
  const foldedRef = useRef(onFolded);

  const progress = useMotionValue(0);
  const width = useMotionValue(0);
  const height = useMotionValue(0);
  const em = useMotionValue(16);
  const offsetX = useMotionValue(0);
  const offsetY = useMotionValue(0);

  const measureOffset = useCallback(() => {
    const pin = pinRef.current?.getBoundingClientRect();
    const card = positionerRef.current?.getBoundingClientRect();

    if (!pin || !card) {
      return;
    }

    offsetX.set(pin.left - card.left);
    offsetY.set(pin.top - card.top);
  }, [offsetX, offsetY]);

  const cardRef = useCallback(
    (node: HTMLDivElement | null) => {
      observerRef.current?.disconnect();

      if (!node) {
        return;
      }

      const measure = () => {
        width.set(node.offsetWidth);
        height.set(node.offsetHeight);
        em.set(Number(getComputedStyle(node).fontSize.replace("px", "")));
      };

      measure();
      observerRef.current = new ResizeObserver(measure);
      observerRef.current.observe(node);
    },
    [em, height, width],
  );

  useMotionValueEvent(progress, "change", (value) => {
    if (value < 1) {
      measureOffset();
    }
  });

  useEffect(() => {
    foldedRef.current = onFolded;
  }, [onFolded]);

  useEffect(() => {
    if (!open && progress.get() === 0) {
      return () => null;
    }

    let isCurrent = true;

    const playback = animate(
      progress,
      open ? 1 : 0,
      reduced
        ? { duration: 0.18, ease: "linear" }
        : { bounce: open ? bounce : 0, type: "spring", visualDuration: duration },
    );

    const settle = async () => {
      await playback;

      if (isCurrent && !open) {
        foldedRef.current();
      }
    };

    void settle();

    return () => {
      isCurrent = false;
      playback.stop();
    };
  }, [bounce, duration, open, progress, reduced]);

  const spread = useTransform(progress, (value) => clamp(value / SPREAD_END));

  const drop = useTransform(progress, (value) =>
    Math.max(0, (value - DROP_START) / (1 - DROP_START)),
  );

  const clipPath = useTransform(() => {
    if (reduced || progress.get() >= 1) {
      return "none";
    }

    const unit = em.get();
    const pin = PIN_EM * unit;
    const right = (1 - spread.get()) * (width.get() - pin);
    const strip = lerp(pin, STRIP_EM * unit, spread.get());
    const bottom = height.get() - lerp(strip, height.get(), clamp(drop.get()));
    const round = lerp(PIN_EM / 2, RADIUS_EM, clamp(drop.get())) * unit;

    return `inset(0px ${right}px ${bottom}px 0px round ${round}px)`;
  });

  const x = useTransform(() => (reduced ? 0 : offsetX.get() * (1 - spread.get())));

  const y = useTransform(() => {
    const overshoot = Math.max(0, progress.get() - 1) * OVERSHOOT_EM * em.get();

    return reduced ? 0 : offsetY.get() * (1 - spread.get()) + overshoot;
  });

  const contentY = useTransform(() =>
    reduced || progress.get() === 1 ? 0 : (drop.get() - 1) * em.get(),
  );

  const seed = useTransform(() => (reduced ? 0 : 1 - clamp(drop.get() * 2.4)));

  const seedScale = useTransform(() => {
    const pin = PIN_EM * em.get();
    const full = Math.max(pin, width.get());

    return lerp(pin / full, 1, spread.get());
  });

  const lift = useTransform(() => (reduced ? 1 : clamp((drop.get() - 0.45) / 0.55)));
  const opacity = useTransform(() => (reduced ? progress.get() : 1));

  return {
    cardRef,
    clipPath,
    contentY,
    lift,
    opacity,
    pinRef,
    positionerRef,
    seed,
    seedScale,
    x,
    y,
  };
};
