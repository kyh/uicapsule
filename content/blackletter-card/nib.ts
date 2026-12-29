export interface Glyph {
  x: number;
  width: number;
}

export interface MeasuredLine {
  text: string;
  width: number;
  glyphs: readonly Glyph[];
}

export interface PlacedLine {
  text: string;
  baseline: number;
}

interface Cut {
  bottom: number;
  left: number;
  line: number;
  right: number;
  start: number;
  top: number;
}

export interface Script {
  cuts: readonly Cut[];
  fontSize: number;
  letters: number;
  lines: readonly PlacedLine[];
  /** Width of the pen, in card units. */
  pen: number;
  /** Total length of the writing, in strokes. */
  length: number;
}

export interface Nib {
  /** Width of the pen, in card units. */
  width: number;
  /** Angle the pen is held at, in degrees. */
  angle: number;
}

/** Font size the letters are measured at. */
export const MEASURE = 100;

export const PLATE = { height: 280, width: 336 };

const CENTER = PLATE.width / 2;
const BASELINE = 250;
const LEADING = 0.8;
const LARGEST = 72;
const LINE_ROOM = 300;
const COLUMN_ROOM = 120;
const DOWN = 0.76;
const LIFT = 0.7;
const OVERLAP = 0.6;

const MOST_LINES = 3;

const clamp = (value: number) => Math.min(1, Math.max(0, value));
const glide = (t: number) => t * t * (3 - 2 * t);

/** One word to a line, doubled up once there are more than three. */
export const stack = (name: string) => {
  const words = name.split(/\s+/u).filter((word) => word !== "");
  const count = Math.min(MOST_LINES, words.length);

  return Array.from({ length: count }, (_, line) =>
    words
      .slice(
        Math.round((line * words.length) / count),
        Math.round(((line + 1) * words.length) / count),
      )
      .join(" "),
  );
};

export const compose = (measured: readonly MeasuredLine[], { angle, width: pen }: Nib) => {
  const widest = Math.max(1, ...measured.map(({ width }) => width));

  const fontSize = Math.min(
    LARGEST,
    (LINE_ROOM / widest) * MEASURE,
    COLUMN_ROOM / (LEADING * Math.max(1, measured.length)),
  );

  const scale = fontSize / MEASURE;
  const slant = Math.tan((angle * Math.PI) / 180);

  const lines = measured.map(({ text }, index) => ({
    baseline: BASELINE - (measured.length - 1 - index) * fontSize * LEADING,
    text,
  }));

  const boxes = measured.flatMap(({ glyphs, width }, index) =>
    glyphs.map((glyph) => ({
      baseline: lines[index]?.baseline ?? BASELINE,
      line: index,
      left: CENTER + (glyph.x - width / 2) * scale,
      width: glyph.width * scale,
    })),
  );

  const cuts: Cut[] = [];
  let clock = 0;

  for (const { baseline, left, line, width } of boxes) {
    const count = Math.max(1, Math.round(width / pen));
    const step = width / count;

    for (let index = 0; index < count; index += 1) {
      const from = left + index * step - OVERLAP;
      const to = left + (index + 1) * step + OVERLAP;

      cuts.push({
        bottom: baseline + fontSize * 0.3 + slant * (to - from),
        left: from,
        line,
        right: to,
        start: clock,
        top: baseline - fontSize * 0.86,
      });

      clock += 1;
    }

    clock += LIFT;
  }

  const script: Script = {
    cuts,
    fontSize,
    length: Math.max(1, clock - LIFT),
    letters: boxes.length,
    lines,
    pen,
  };

  return script;
};

const reach = ({ bottom, start, top }: Cut, clock: number) =>
  top + (bottom - top) * glide(clamp((clock - start) / DOWN));

const wedge = (cut: Cut, clock: number, angle: number) => {
  const { left, right, top } = cut;
  const low = reach(cut, clock);
  const high = Math.max(top, low - Math.tan((angle * Math.PI) / 180) * (right - left));

  return `M${left.toFixed(1)} ${top.toFixed(1)}H${right.toFixed(1)}V${high.toFixed(1)}L${left.toFixed(1)} ${low.toFixed(1)}Z`;
};

const EMPTY = "M0 0Z";

/** What the pen has covered of one line, as path data. `within` keeps only the latest strokes. */
export const inked = (
  { cuts, length }: Script,
  line: number,
  { angle, progress, within = Infinity }: { angle: number; progress: number; within?: number },
) => {
  const clock = progress * length;

  return (
    cuts
      .filter(
        (cut) =>
          cut.line === line && progress > 0 && cut.start < clock && cut.start > clock - within,
      )
      .map((cut) => wedge(cut, clock, angle))
      .join("") || EMPTY
  );
};

/** Where the middle of the pen's edge sits. */
export const penAt = ({ cuts, length }: Script, progress: number, angle: number) => {
  const clock = progress * length;
  const index = cuts.findLastIndex(({ start }) => start <= clock);
  const cut = cuts[Math.max(0, index)];
  const next = cuts[index + 1] ?? cut;

  if (!cut || !next) {
    return { x: CENTER, y: 0 };
  }

  const half = (Math.tan((angle * Math.PI) / 180) * (cut.right - cut.left)) / 2;
  const x = (cut.left + cut.right) / 2;
  const y = reach(cut, clock) - half;
  const lifted = cut.start + DOWN;
  const t = glide(clamp((clock - lifted) / Math.max(0.01, next.start - lifted)));

  return {
    x: x + ((next.left + next.right) / 2 - x) * t,
    y: y + (next.top - y) * t,
  };
};
