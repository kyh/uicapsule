import {
  addDitherCells,
  bayer,
  clamp01,
  hexToRgb,
  LAST_STAGE,
  mix,
  rgbString,
  STAGE_ENDS,
  stagesFor,
} from "./dither-render";
import type { Rgb } from "./dither-render";

export const DANGER = "#c2412d";
export const SUCCESS = "#2f7d4f";
export const LEAVE_MS = 720;

const BAND = 30;
const REVEAL_EDGE = 56;
const REVEAL_SECONDS = 0.55;

export interface Palette {
  danger: Rgb;
  dot: Rgb;
  ink: Rgb;
  paper: Rgb;
  track: Rgb;
}

export const paletteFor = (ink: string, paper: string) => {
  const inkRgb = hexToRgb(ink);
  const paperRgb = hexToRgb(paper);
  const zone = mix(paperRgb, inkRgb, 0.05);

  const palette: Palette = {
    danger: hexToRgb(DANGER),
    dot: mix(zone, inkRgb, 0.24),
    ink: inkRgb,
    paper: paperRgb,
    track: mix(paperRgb, inkRgb, 0.11),
  };

  return palette;
};

export interface SceneConfig {
  coarseCell: number;
  palette: Palette;
  reduced: boolean;
  spotlightRadius: number;
}

export interface SceneState {
  bar: number;
  crawl: boolean;
  failed: boolean;
  fade: number;
  front: number;
  leavingAt: number;
  origin: { x: number; y: number };
  q: number;
  qAtLeave: number;
  reveal: number;
  spot: { a: number; target: number; x: number; y: number };
  src: string;
  stages: HTMLCanvasElement[];
  target: number;
}

export const createScene = () => {
  const scene: SceneState = {
    bar: 0,
    crawl: false,
    failed: false,
    fade: 1,
    front: -1,
    leavingAt: 0,
    origin: { x: -1, y: -1 },
    q: 0,
    qAtLeave: 0,
    reveal: 1,
    spot: { a: 0, target: 0, x: 0, y: 0 },
    src: "",
    stages: [],
    target: 0,
  };

  return scene;
};

const easeOutCubic = (t: number) => 1 - (1 - t) ** 3;

const approach = (from: number, to: number, rate: number, dt: number) =>
  from + (to - from) * Math.min(1, dt * rate);

const stageAt = (q: number) => {
  let index = 0;

  while (index < LAST_STAGE && q >= (STAGE_ENDS[index + 1] ?? 1)) {
    index += 1;
  }

  return index;
};

export const sizeCanvas = (
  canvas: HTMLCanvasElement,
  width: number,
  height: number,
  dpr: number,
) => {
  const w = Math.round(width * dpr);
  const h = Math.round(height * dpr);

  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
};

export const isReady = (scene: SceneState) =>
  scene.src !== "" && scene.stages.length === STAGE_ENDS.length;

export const advanceScene = (scene: SceneState, config: SceneConfig, now: number, dt: number) => {
  const still = config.reduced;

  scene.spot.a = still ? scene.spot.target : approach(scene.spot.a, scene.spot.target, 10, dt);
  scene.bar = still ? scene.target : approach(scene.bar, scene.target, 9, dt);

  if (scene.leavingAt > 0) {
    const t = clamp01((now - scene.leavingAt) / LEAVE_MS);

    scene.q = scene.qAtLeave * (1 - easeOutCubic(clamp01(t / 0.55)));
    scene.fade = 1 - clamp01((t - 0.4) / 0.6);

    return;
  }

  if (isReady(scene)) {
    scene.q = still ? scene.target : approach(scene.q, scene.target, 10, dt);
    scene.reveal = still ? 1 : Math.min(1, scene.reveal + dt / REVEAL_SECONDS);
  }
};

export const sceneIsMoving = (scene: SceneState, config: SceneConfig) =>
  scene.leavingAt > 0 ||
  Math.abs(scene.spot.a - scene.spot.target) > 0.005 ||
  Math.abs(scene.bar - scene.target) > 0.001 ||
  (scene.crawl && !config.reduced) ||
  (isReady(scene) && (scene.reveal < 1 || Math.abs(scene.target - scene.q) > 0.001));

interface Surface {
  context: CanvasRenderingContext2D;
  height: number;
  width: number;
}

const drawDots = (surface: Surface, palette: Palette) => {
  const { context, height, width } = surface;

  context.fillStyle = rgbString(palette.dot);
  context.beginPath();

  for (let y = 2; y < height; y += 8) {
    for (let x = 2; x < width; x += 8) {
      context.rect(x - 0.75, y - 0.75, 1.5, 1.5);
    }
  }

  context.fill();
};

export const drawSpotlight = (surface: Surface, scene: SceneState, config: SceneConfig) => {
  const { context, height, width } = surface;
  const { spot } = scene;
  const radius = config.spotlightRadius;
  const cell = 4;

  drawDots(surface, config.palette);

  if (spot.a < 0.01) {
    return;
  }

  const firstCol = Math.max(0, Math.floor((spot.x - radius) / cell));
  const lastCol = Math.min(Math.ceil(width / cell), Math.ceil((spot.x + radius) / cell));
  const firstRow = Math.max(0, Math.floor((spot.y - radius) / cell));
  const lastRow = Math.min(Math.ceil(height / cell), Math.ceil((spot.y + radius) / cell));

  context.fillStyle = rgbString(config.palette.ink);
  context.beginPath();

  for (let cy = firstRow; cy < lastRow; cy += 1) {
    for (let cx = firstCol; cx < lastCol; cx += 1) {
      const gap = Math.hypot(cx * cell + 2 - spot.x, cy * cell + 2 - spot.y);
      const glow = spot.a * clamp01(1 - gap / radius) ** 1.5 * 0.94;

      if (glow > bayer(cx, cy)) {
        context.rect(cx * cell + 0.5, cy * cell + 0.5, cell - 1, cell - 1);
      }
    }
  }

  context.fill();
};

interface Layers {
  dpr: number;
  photo: Surface & { canvas: HTMLCanvasElement };
  scratch: Surface & { canvas: HTMLCanvasElement };
}

const resetLayer = (layer: Layers["photo"], dpr: number) => {
  sizeCanvas(layer.canvas, layer.width, layer.height, dpr);
  layer.context.setTransform(dpr, 0, 0, dpr, 0, 0);
  layer.context.globalCompositeOperation = "source-over";
  layer.context.clearRect(0, 0, layer.width, layer.height);
};

const sweepNextStage = (layers: Layers, scene: SceneState, config: SceneConfig, index: number) => {
  const next = scene.stages[index + 1];
  const { photo, scratch } = layers;
  const start = STAGE_ENDS[index] ?? 0;
  const end = STAGE_ENDS[index + 1] ?? 1;
  const front = clamp01((scene.q - start) / (end - start)) * (photo.height + BAND);

  if (!next || front <= 0) {
    return -1;
  }

  const cell = Math.max(2, stagesFor(config.coarseCell)[index + 1]?.cell ?? 2);
  const bandTop = front - BAND;

  resetLayer(scratch, layers.dpr);
  scratch.context.imageSmoothingEnabled = index + 1 === LAST_STAGE;
  scratch.context.drawImage(next, 0, 0, scratch.width, scratch.height);
  scratch.context.globalCompositeOperation = "destination-in";
  scratch.context.beginPath();

  if (bandTop > 0) {
    scratch.context.rect(0, 0, scratch.width, Math.floor(bandTop / cell) * cell);
  }

  addDitherCells(
    scratch.context,
    {
      cell,
      cols: [0, Math.ceil(scratch.width / cell)],
      rows: [
        Math.max(0, Math.floor(bandTop / cell)),
        Math.ceil(Math.min(scratch.height, front) / cell),
      ],
    },
    (_x, y) => (front - y) / BAND,
  );
  scratch.context.fill();
  photo.context.drawImage(scratch.canvas, 0, 0, photo.width, photo.height);

  return front <= photo.height ? front : -1;
};

const maskReveal = (photo: Layers["photo"], scene: SceneState) => {
  const { context, height, width } = photo;
  const ox = scene.origin.x < 0 ? width / 2 : scene.origin.x;
  const oy = scene.origin.y < 0 ? height / 2 : scene.origin.y;
  const radius = easeOutCubic(scene.reveal) * (Math.hypot(width, height) + REVEAL_EDGE);
  const cell = 4;

  context.globalCompositeOperation = "destination-in";
  context.beginPath();
  addDitherCells(
    context,
    { cell, cols: [0, Math.ceil(width / cell)], rows: [0, Math.ceil(height / cell)] },
    (x, y) => Math.min((radius - Math.hypot(x - ox, y - oy)) / REVEAL_EDGE, scene.fade),
  );
  context.fill();
  context.globalCompositeOperation = "source-over";
};

export const composePhoto = (layers: Layers, scene: SceneState, config: SceneConfig) => {
  const { photo } = layers;
  const index = stageAt(scene.q);
  const current = scene.stages[index];

  resetLayer(photo, layers.dpr);

  if (current) {
    photo.context.imageSmoothingEnabled = index === LAST_STAGE;
    photo.context.drawImage(current, 0, 0, photo.width, photo.height);
  }

  scene.front = sweepNextStage(layers, scene, config, index);

  if (scene.reveal < 1 || scene.fade < 1) {
    maskReveal(photo, scene);
  }
};

export const drawScanLine = (surface: Surface, scene: SceneState) => {
  if (scene.front <= 0 || scene.leavingAt > 0 || (!scene.crawl && !scene.failed)) {
    return;
  }

  surface.context.fillStyle = scene.failed ? DANGER : "rgb(255 255 255 / 0.85)";
  surface.context.fillRect(0, Math.round(scene.front) - 0.5, surface.width, 1);
};

export const drawBar = (
  bar: HTMLCanvasElement,
  scene: SceneState,
  config: SceneConfig,
  frame: { dpr: number; now: number },
) => {
  const context = bar.getContext("2d");

  if (!context) {
    return;
  }

  const width = bar.clientWidth;
  const height = 6;
  const cell = 2;
  const head = scene.bar * width;
  const shift = scene.crawl && !config.reduced ? Math.floor((frame.now / 1000) * 14) : 0;
  const complete = scene.bar >= 0.999;
  const { palette } = config;

  sizeCanvas(bar, width, height, frame.dpr);
  context.setTransform(frame.dpr, 0, 0, frame.dpr, 0, 0);
  context.fillStyle = rgbString(palette.track);
  context.fillRect(0, 0, width, height);
  context.fillStyle = rgbString(scene.failed ? palette.danger : palette.ink);
  context.beginPath();

  for (let cy = 0; cy < height / cell; cy += 1) {
    for (let cx = 0; cx < width / cell; cx += 1) {
      if (complete || (head - cx * cell) / 34 + 0.12 > bayer(cx - shift, cy)) {
        context.rect(cx * cell, cy * cell, cell, cell);
      }
    }
  }

  context.fill();
};
