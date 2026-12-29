"use client";

import { useEffect, useRef, useState } from "react";
import type { SyntheticEvent } from "react";
import { useReducedMotion } from "motion/react";

import type { Performer } from "./performer";

const IDLE_MS = 6000;

/** Runs the loaded take while nobody is at the controls, and looks after the hidden page. */
export const useShow = (performer: Performer, enabled: boolean) => {
  const timer = useRef(0);
  const [resting, setResting] = useState(true);
  const still = useReducedMotion() === true;
  const playing = enabled && resting && !still;

  useEffect(() => {
    if (!playing) {
      return () => null;
    }

    const start = window.setTimeout(performer.perform, 500);

    return () => {
      window.clearTimeout(start);
      performer.pauseShow();
    };
  }, [performer, playing]);

  useEffect(() => {
    if (!enabled) {
      performer.cueShow();
    }
  }, [enabled, performer]);

  useEffect(() => {
    const onVisibility = () => {
      performer.wake(!document.hidden);
    };

    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.clearTimeout(timer.current);
      performer.halt();
      performer.mute();
    };
  }, [performer]);

  return (event: SyntheticEvent) => {
    const { target } = event;

    const onTransport =
      target instanceof Element && target.closest("[data-slot=midi-controller-transport]") !== null;

    if (!onTransport) {
      performer.pauseShow();
      setResting(false);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => {
        setResting(true);
      }, IDLE_MS);
    }
  };
};
