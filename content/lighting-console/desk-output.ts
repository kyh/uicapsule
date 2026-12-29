import { animate, motionValue } from "motion/react";
import type { MotionValue } from "motion/react";
import type { Look } from "./look";

const FADE = [0.4, 0, 0.35, 1] as const;

export const dials = ["pan", "tilt", "zoom", "rate"] as const;

export type Dial = (typeof dials)[number];

/** The live signal: what the desk is putting out right now, mid-fade included. */
export const createDeskOutput = (look: Look) => {
  const values = {
    blackout: motionValue(1),
    fade: motionValue(1),
    fx: motionValue(look.fx),
    gels: look.gels.map((gel) => motionValue(gel)),
    house: motionValue(look.house),
    latches: look.latches.map((latch) => motionValue(latch ? 1 : 0)),
    levels: look.levels.map((level) => motionValue(level)),
    master: motionValue(1),
    pan: motionValue(look.pan),
    rate: motionValue(look.rate),
    tilt: motionValue(look.tilt),
    zoom: motionValue(look.zoom),
  };

  const lanes = (next: Look) => {
    const found = [
      { target: next.fx, value: values.fx },
      { target: next.house, value: values.house },
      ...dials.map((dial) => ({ target: next[dial], value: values[dial] })),
    ];

    const collect = (bank: readonly MotionValue<number>[], targets: readonly number[]) => {
      for (const [head, value] of bank.entries()) {
        found.push({ target: targets[head] ?? 0, value });
      }
    };

    collect(values.levels, next.levels);
    collect(values.gels, next.gels);
    collect(
      values.latches,
      next.latches.map((latch) => (latch ? 1 : 0)),
    );

    return found;
  };

  return {
    ...values,
    fadeTo: (next: Look, seconds: number) => {
      values.fade.set(0);
      animate(values.fade, 1, { duration: seconds, ease: "linear" });

      for (const { target, value } of lanes(next)) {
        animate(value, target, { duration: seconds, ease: FADE });
      }
    },
    fadeHouse: (house: number) => {
      animate(values.house, house, { duration: 0.9, ease: FADE });
    },
    hold: () => {
      values.fade.stop();
      values.fade.set(1);

      for (const value of [values.fx, values.house, ...values.levels, ...values.gels]) {
        value.stop();
      }

      for (const dial of dials) {
        values[dial].stop();
      }

      const held: Look = {
        fx: values.fx.get(),
        gels: values.gels.map((gel) => gel.get()),
        house: values.house.get(),
        latches: values.latches.map((latch) => latch.get() > 0.5),
        levels: values.levels.map((level) => level.get()),
        pan: values.pan.get(),
        rate: values.rate.get(),
        tilt: values.tilt.get(),
        zoom: values.zoom.get(),
      };

      return held;
    },
  };
};

export type DeskOutput = ReturnType<typeof createDeskOutput>;

/** Moves one value by hand: it leaves any fade it was part of. */
export const nudge = (value: MotionValue<number>, target: number, smooth: boolean) => {
  value.stop();

  if (smooth) {
    animate(value, target, { bounce: 0, type: "spring", visualDuration: 0.18 });
  } else {
    value.set(target);
  }
};
