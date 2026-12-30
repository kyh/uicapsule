/** Frames on one sheet. */
export const SHEET_FRAMES = 16;

const MOMENT_STEP = 0.05;

const MOMENT_SPAN = MOMENT_STEP * (SHEET_FRAMES - 1);

const COMPRESSION_NOISE = 0.0005;

const MOST_PER_CHANGE = 0.25;

const NEAR_BEST = 0.98;

/** One frame of a scan: when it shows, and the share of the picture (0 to 1) that changed since the frame before it. */
export interface Change {
  at: number;
  changed: number;
}

/** The times of a sheet that covers a whole clip: its first frame, its last, and evenly between. */
export const overviewTimes = (first: number, last: number) =>
  Array.from(
    { length: SHEET_FRAMES },
    (_, index) => first + ((last - first) * index) / (SHEET_FRAMES - 1),
  );

const motionFrom = (changes: Change[], start: number) =>
  changes
    .filter(
      ({ at, changed }) => at > start && at <= start + MOMENT_SPAN && changed > COMPRESSION_NOISE,
    )
    .reduce((sum, { changed }) => sum + Math.sqrt(Math.min(changed, MOST_PER_CHANGE)), 0);

/**
 * The times of a sheet that covers a clip's busiest moment, or null when nothing in it moves, or
 * when the overview is already about as close-set. The busiest is where the most keeps moving: each
 * change counts by its square root and only up to a quarter of the picture, so a small element
 * sliding for half a second outweighs one hard cut. Of equally busy moments it takes the latest
 * start, which puts the motion's first frame at the top of the sheet and leaves the rest for how it
 * settles.
 */
export const momentTimes = (changes: Change[], first: number, last: number) => {
  if (last - first <= MOMENT_SPAN * 2) {
    return null;
  }

  const starts = changes
    .map(({ at }) => Math.min(at, last - MOMENT_SPAN))
    .map((start) => ({ motion: motionFrom(changes, start), start }));

  const best = Math.max(0, ...starts.map(({ motion }) => motion));

  const busiest = starts.findLast(({ motion }) => motion >= best * NEAR_BEST);

  return best === 0 || busiest === undefined
    ? null
    : Array.from({ length: SHEET_FRAMES }, (_, index) => busiest.start + index * MOMENT_STEP);
};
