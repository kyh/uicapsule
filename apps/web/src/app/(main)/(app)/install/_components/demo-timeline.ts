import { useEffect, useEffectEvent, useState } from "react";

/** One moment in a demo: at `at` milliseconds into the loop, these fields of the scene change. */
export interface Beat<S> {
  at: number;
  set: Partial<S>;
}

const sceneAt = <S extends object>(initial: S, beats: Beat<S>[], time: number) => {
  const scene = { ...initial };

  for (const beat of beats) {
    if (beat.at <= time) {
      Object.assign(scene, beat.set);
    }
  }

  return scene;
};

/**
 * Plays `beats` on a loop of `length` milliseconds while `playing`, from the start each time it
 * begins. Stopped, it shows the scene at `poster`, the one frame that tells the story alone.
 * `onLoop` hears each time the loop wraps.
 */
export const useTimeline = <S extends object>({
  beats,
  initial,
  length,
  onLoop,
  playing,
  poster,
}: {
  beats: Beat<S>[];
  initial: S;
  length: number;
  onLoop?: () => void;
  playing: boolean;
  poster: number;
}) => {
  const [time, setTime] = useState(0);

  const looped = useEffectEvent(() => {
    onLoop?.();
  });

  useEffect(() => {
    if (!playing) {
      return () => {
        setTime(0);
      };
    }

    const stops = [...new Set(beats.map((beat) => beat.at)), length].toSorted((a, b) => a - b);
    let timer: ReturnType<typeof setTimeout> | undefined;

    const schedule = (index: number, origin: number) => {
      const stop = stops[index];

      if (stop === undefined) {
        looped();
        setTime(0);
        schedule(0, performance.now());

        return;
      }

      timer = setTimeout(
        () => {
          setTime(stop);
          schedule(index + 1, origin);
        },
        Math.max(0, origin + stop - performance.now()),
      );
    };

    schedule(0, performance.now());

    return () => {
      clearTimeout(timer);
    };
  }, [beats, length, playing]);

  return sceneAt(initial, beats, playing ? time : poster);
};
