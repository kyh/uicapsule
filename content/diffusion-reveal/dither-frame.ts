import {
  addDitherCells,
  bayer,
  clamp01,
  LAST_STAGE,
  STAGE_ENDS,
  STAGES,
  stageAt,
} from "./dither-stages";

const BAND = 30;
const REVEAL_EDGE = 60;

export interface Surface {
  canvas: HTMLCanvasElement;
  context: CanvasRenderingContext2D;
  height: number;
  width: number;
}

export const surface = (
  width: number,
  height: number,
  scale: number,
  existing?: HTMLCanvasElement,
) => {
  const canvas = existing ?? document.createElement("canvas");

  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);

  const context = canvas.getContext("2d");

  if (!context) {
    return null;
  }

  context.setTransform(scale, 0, 0, scale, 0, 0);

  const made: Surface = { canvas, context, height, width };

  return made;
};

const easeOutCubic = (t: number) => 1 - (1 - t) ** 3;

const sweepNext = (target: Surface, scratch: Surface, stages: HTMLCanvasElement[], q: number) => {
  const index = stageAt(q);
  const next = stages[index + 1];
  const { height, width } = target;
  const start = STAGE_ENDS[index] ?? 0;
  const end = STAGE_ENDS[index + 1] ?? 1;
  const front = clamp01((q - start) / (end - start)) * (height + BAND);

  if (!next || front <= 0) {
    return -1;
  }

  const cell = Math.max(2, STAGES[index + 1]?.cell ?? 2);
  const bandTop = front - BAND;
  const { context } = scratch;

  context.globalCompositeOperation = "source-over";
  context.clearRect(0, 0, width, height);
  context.imageSmoothingEnabled = index + 1 === LAST_STAGE;
  context.drawImage(next, 0, 0, width, height);
  context.globalCompositeOperation = "destination-in";
  context.beginPath();

  if (bandTop > 0) {
    context.rect(0, 0, width, Math.floor(bandTop / cell) * cell);
  }

  addDitherCells(
    context,
    {
      cell,
      cols: [0, Math.ceil(width / cell)],
      rows: [Math.max(0, Math.floor(bandTop / cell)), Math.ceil(Math.min(height, front) / cell)],
    },
    (_x, y) => (front - y) / BAND,
  );
  context.fill();
  target.context.drawImage(scratch.canvas, 0, 0, width, height);

  return front <= height ? front : -1;
};

const maskBloom = (target: Surface, reveal: number) => {
  const { context } = target;
  const { height, width } = target;
  const radius = easeOutCubic(reveal) * (Math.hypot(width, height) / 2 + REVEAL_EDGE);
  const cell = 4;

  context.globalCompositeOperation = "destination-in";
  context.beginPath();
  addDitherCells(
    context,
    { cell, cols: [0, Math.ceil(width / cell)], rows: [0, Math.ceil(height / cell)] },
    (x, y) => (radius - Math.hypot(x - width / 2, y - height / 2)) / REVEAL_EDGE,
  );
  context.fill();
  context.globalCompositeOperation = "source-over";
};

interface FrameState {
  crawling: boolean;
  q: number;
  reveal: number;
}

export const composeFrame = (
  target: Surface,
  scratch: Surface,
  stages: HTMLCanvasElement[],
  frame: FrameState,
) => {
  const { context } = target;
  const { height, width } = target;
  const index = stageAt(frame.q);
  const current = stages[index];

  context.globalCompositeOperation = "source-over";
  context.clearRect(0, 0, width, height);

  if (current) {
    context.imageSmoothingEnabled = index === LAST_STAGE;
    context.drawImage(current, 0, 0, width, height);
  }

  const front = sweepNext(target, scratch, stages, frame.q);

  if (frame.reveal < 1) {
    maskBloom(target, frame.reveal);
  }

  if (front > 0 && frame.crawling) {
    context.fillStyle = "rgb(255 255 255 / 0.8)";
    context.fillRect(0, Math.round(front) - 0.5, width, 1);
  }
};

export const drawGrain = (target: Surface, amount: number, seed: number) => {
  if (amount < 0.01) {
    return;
  }

  const { context } = target;
  const { height, width } = target;
  const cell = 2;
  let state = (seed % 2_147_483_646) + 1;

  context.fillStyle = `rgb(255 255 255 / ${String(Math.min(0.6, amount * 0.6))})`;
  context.beginPath();

  for (let y = 0; y < height; y += cell) {
    for (let x = 0; x < width; x += cell) {
      state = (state * 16_807) % 2_147_483_647;

      if (state / 2_147_483_647 < amount * 0.35) {
        context.rect(x, y, cell, cell);
      }
    }
  }

  context.fill();
};

interface BarState {
  color: string;
  crawl: number;
  progress: number;
  track: string;
}

export const drawBar = (bar: HTMLCanvasElement, state: BarState) => {
  const context = bar.getContext("2d");
  const dpr = Math.min(3, window.devicePixelRatio || 1);
  const width = bar.clientWidth;
  const height = 4;
  const cell = 2;

  if (!context || width === 0) {
    return;
  }

  if (bar.width !== Math.round(width * dpr)) {
    bar.width = Math.round(width * dpr);
    bar.height = Math.round(height * dpr);
  }

  const head = state.progress * width;
  const complete = state.progress >= 0.999;

  context.setTransform(dpr, 0, 0, dpr, 0, 0);
  context.clearRect(0, 0, width, height);
  context.fillStyle = state.track;
  context.fillRect(0, 0, width, height);
  context.fillStyle = state.color;
  context.beginPath();

  for (let cy = 0; cy < height / cell; cy += 1) {
    for (let cx = 0; cx < width / cell; cx += 1) {
      if (complete || (head - cx * cell) / 34 + 0.12 > bayer(cx - state.crawl, cy)) {
        context.rect(cx * cell, cy * cell, cell, cell);
      }
    }
  }

  context.fill();
};
