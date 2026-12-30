export interface HalftoneLook {
  /** Rows of dots from top to bottom. */
  density: number;
  ink: string;
  paper: string;
  /** How far dots grow under the pointer, 0 to 1. */
  swell: number;
}

export interface Cell {
  column: number;
  row: number;
}

const BLOCK = 4;
const INVERTED_ABOVE = 0.85;
const TRAIL_RADIUS = 3.4;
const TRAIL_FADE = 2.1;
const FULL_DOT = 0.46;

export interface Halftone {
  columns: number;
  context: CanvasRenderingContext2D;
  /** Lingering pointer pressure per dot, from 0 to 1. */
  energy: Float32Array;
  rows: number;
}

export const createHalftone = (canvas: HTMLCanvasElement) => {
  const context = canvas.getContext("2d", { alpha: false });

  if (!context) {
    return null;
  }

  const halftone: Halftone = { columns: 0, context, energy: new Float32Array(0), rows: 0 };

  return halftone;
};

const blockNoise = (column: number, row: number) => {
  const wave =
    Math.sin(Math.floor(column / BLOCK) * 446.184 + Math.floor(row / BLOCK) * 1061.615) *
    43_758.5453;

  return wave - Math.floor(wave);
};

const inkField = (column: number, row: number, time: number) => {
  const broad = Math.sin(column * 0.12 + time) * Math.cos(row * 0.12 - time * 0.7);
  const fine = Math.sin(column * 0.18 - time * 1.1) * Math.cos(row * 0.08 + time * 1.3);

  return (broad + fine) * 0.5;
};

export const fitHalftone = (halftone: Halftone, density: number, ratio: number) => {
  const columns = Math.ceil(density * ratio);

  if (halftone.rows !== density || halftone.columns !== columns) {
    halftone.rows = density;
    halftone.columns = columns;
    halftone.energy = new Float32Array(density * columns);
  }
};

/** Presses the dots around a point, given in grid cells. */
export const press = ({ columns, energy, rows }: Halftone, x: number, y: number) => {
  const reach = Math.ceil(TRAIL_RADIUS * 2);

  for (let row = Math.max(0, Math.floor(y - reach)); row < Math.min(rows, y + reach); row += 1) {
    for (
      let column = Math.max(0, Math.floor(x - reach));
      column < Math.min(columns, x + reach);
      column += 1
    ) {
      const distance = Math.hypot(column + 0.5 - x, row + 0.5 - y) / TRAIL_RADIUS;
      const at = row * columns + column;

      energy[at] = Math.max(energy[at] ?? 0, Math.exp(-distance * distance));
    }
  }
};

/** Lets the pressure fade and reports whether any is left. */
export const relax = ({ energy }: Halftone, seconds: number) => {
  const keep = Math.exp(-seconds * TRAIL_FADE);
  let live = false;

  for (const [at, value] of energy.entries()) {
    const next = value * keep;

    energy[at] = next < 0.004 ? 0 : next;
    live ||= next >= 0.004;
  }

  return live;
};

const printDots = (context: CanvasRenderingContext2D, dots: readonly number[], color: string) => {
  context.fillStyle = color;
  context.beginPath();

  for (let at = 0; at < dots.length; at += 3) {
    const [x = 0, y = 0, radius = 0] = dots.slice(at, at + 3);

    context.moveTo(x + radius, y);
    context.arc(x, y, radius, 0, Math.PI * 2);
  }

  context.fill();
};

export const drawHalftone = (
  { columns, context, energy, rows }: Halftone,
  { ink, paper, swell }: HalftoneLook,
  time: number,
) => {
  const { height, width } = context.canvas;
  const cell = height / rows;
  const inkDots: number[] = [];
  const paperDots: number[] = [];

  context.fillStyle = paper;
  context.fillRect(0, 0, width, height);
  context.fillStyle = ink;

  for (let row = 0; row < rows; row += 1) {
    const lifted = rows - 1 - row;

    for (let column = 0; column < columns; column += 1) {
      const pressure = (energy[row * columns + column] ?? 0) * swell;

      const radius =
        ((inkField(column, lifted, time) * 0.5 + 0.5) * FULL_DOT + pressure * 0.42) * cell;

      const inverted = blockNoise(column, lifted) > INVERTED_ABOVE;

      if (inverted) {
        context.fillRect(column * cell - 0.25, row * cell - 0.25, cell + 0.5, cell + 0.5);
      }

      if (radius > 0.2) {
        (inverted ? paperDots : inkDots).push((column + 0.5) * cell, (row + 0.5) * cell, radius);
      }
    }
  }

  printDots(context, inkDots, ink);
  printDots(context, paperDots, paper);
};
