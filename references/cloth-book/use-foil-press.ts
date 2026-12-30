import { useCallback, useEffect, useRef, useState } from "react";
import type { RefObject } from "react";
import { useAnimationFrame, useMotionValue, useReducedMotion, useSpring } from "motion/react";

import { loadCoverFonts } from "./cover-art";
import type { CoverCopy } from "./cover-art";
import { createCoverRenderer } from "./cover-renderer";
import type { CoverLook, CoverRenderer } from "./cover-renderer";
import { createPress, stepPress } from "./foil-press";
import { createFramePacer } from "./frame-pacer";

const FOLLOW = { damping: 26, stiffness: 120 };
const THUD = { damping: 13, stiffness: 420 };
const MAX_STEP = 0.1;
const IDLE_SECONDS = 5;
const DREAM = { after: 1.5, every: 6.4, hold: 1.6 };

interface FoilPressOptions {
  autoPlay: boolean;
  canvasRef: RefObject<HTMLCanvasElement | null>;
  copy: CoverCopy;
  drift: number;
  look: CoverLook;
  onStamp: ((coverage: number) => void) | undefined;
  pressTime: number;
  tilt: number;
}

export const useFoilPress = ({
  autoPlay,
  canvasRef,
  copy,
  drift,
  look,
  onStamp,
  pressTime,
  tilt,
}: FoilPressOptions) => {
  const isStill = useReducedMotion() ?? false;
  const renderer = useRef<CoverRenderer | null>(null);
  const pace = useRef(createFramePacer());
  const press = useRef(createPress(1));
  const isHeld = useRef(false);
  const wasTapped = useRef(false);
  const lastTime = useRef(0);
  const idle = useRef(IDLE_SECONDS);
  const dream = useRef(DREAM.every - DREAM.after);
  const [status, setStatus] = useState<"flat" | "live" | "waiting">("waiting");
  const [coverage, setCoverage] = useState(1);
  const pointer = useRef<{ x: number; y: number } | undefined>(undefined);
  const lightX = useSpring(-150, FOLLOW);
  const lightY = useSpring(210, FOLLOW);
  const tiltX = useSpring(0, FOLLOW);
  const tiltY = useSpring(0, FOLLOW);
  const depthTarget = useMotionValue(0);
  const depth = useSpring(depthTarget, THUD);

  useEffect(() => {
    const canvas = canvasRef.current;

    if (!canvas) {
      return () => null;
    }

    const made = createCoverRenderer(canvas);

    renderer.current = made;
    setStatus(made ? "live" : "flat");

    return () => {
      made?.dispose();
      renderer.current = null;
    };
  }, [canvasRef]);

  useEffect(() => {
    let isCurrent = true;

    renderer.current?.setCopy(copy);

    const repaint = async () => {
      await loadCoverFonts();

      if (isCurrent) {
        renderer.current?.setCopy(copy);
      }
    };

    void repaint();

    return () => {
      isCurrent = false;
    };
  }, [copy]);

  useEffect(() => {
    const track = (event: PointerEvent) => {
      const rect = canvasRef.current?.getBoundingClientRect();

      idle.current = 0;

      if (rect && rect.width > 0) {
        pointer.current = {
          x: (event.clientX - rect.left - rect.width / 2) / (Math.min(rect.width, rect.height) / 2),
          y: (rect.top + rect.height / 2 - event.clientY) / (rect.height / 2),
        };
      }
    };

    window.addEventListener("pointermove", track);
    window.addEventListener("pointerdown", track);

    return () => {
      window.removeEventListener("pointermove", track);
      window.removeEventListener("pointerdown", track);
    };
  }, [canvasRef]);

  useAnimationFrame((time) => {
    const elapsed = Math.max(0, time - lastTime.current) / 1000;
    const dt = Math.min(elapsed, MAX_STEP);

    const isIdle = idle.current > IDLE_SECONDS && !isHeld.current;
    const canDream = autoPlay && !isStill && isIdle;

    lastTime.current = time;
    idle.current += dt;
    dream.current = canDream ? (dream.current + dt) % DREAM.every : 0;

    const isDreaming = canDream && dream.current > DREAM.every - DREAM.hold;
    const before = press.current;

    press.current = isStill
      ? { ...before, coverage: Math.min(1, before.coverage + dt * 2) }
      : stepPress(before, isHeld.current || wasTapped.current || isDreaming, dt, {
          feed: 0.48,
          leave: 0.9,
          press: pressTime,
        });

    wasTapped.current = false;

    if (before.mode === "pressing" && press.current.mode === "leaving") {
      setCoverage(press.current.coverage);
      onStamp?.(press.current.coverage);
    }

    const wander = (time / 1000) * drift;

    const roam = isStill
      ? { x: -0.3, y: 0.45 }
      : { x: Math.sin(wander * 0.62) * 0.85, y: 0.18 + Math.sin(wander * 0.41 + 1.3) * 0.62 };

    const target = isIdle ? roam : (pointer.current ?? roam);
    const calm = 1 - press.current.pressure * 0.8;

    lightX.set(target.x * 330);
    lightY.set(target.y * 380);
    tiltX.set(isStill ? 0 : -target.y * tilt * calm * (Math.PI / 180));
    tiltY.set(isStill ? 0 : target.x * tilt * calm * (Math.PI / 180));
    depthTarget.set(press.current.pressure * 26);

    renderer.current?.draw({
      depth: depth.get(),
      light: { x: lightX.get(), y: lightY.get() },
      look,
      press: press.current,
      quality: pace.current(elapsed),
      tilt: { x: tiltX.get(), y: tiltY.get() },
    });
  });

  const hold = useCallback(() => {
    idle.current = 0;
    isHeld.current = true;
    wasTapped.current = true;

    if (isStill) {
      press.current = createPress(0);
      onStamp?.(1);
    }
  }, [isStill, onStamp]);

  const release = useCallback(() => {
    idle.current = 0;
    isHeld.current = false;
  }, []);

  return { coverage, hold, release, status };
};
