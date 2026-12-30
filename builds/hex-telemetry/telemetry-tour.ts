const LIVE_S = 4.2;
const CLIMB_S = 1.9;
const SCRUB_S = 2.4;
const REST_S = 0.5;
const CLIMB_ROWS = 5;

export const TOUR_S = LIVE_S + CLIMB_S + SCRUB_S + REST_S;

const ease = (t: number) => t * t * (3 - 2 * t);

export const tourOffset = (clock: number, window: number) => {
  const time = (clock % TOUR_S) - LIVE_S;

  if (time < 0) {
    return null;
  }

  if (time < CLIMB_S) {
    return { back: 2 + Math.floor((time / CLIMB_S) * CLIMB_ROWS), source: "tour" as const };
  }

  const start = 1 + CLIMB_ROWS;
  const progress = ease(Math.min(1, (time - CLIMB_S) / SCRUB_S));

  return {
    back: Math.round(start + (window * 0.72 - start) * progress),
    source: "curve" as const,
  };
};
