import { linePoints } from "./geometry.ts";
import type { Box, Points } from "./geometry.ts";
import type { Part } from "./measure.ts";

const PHASE_MS = {
  field: [0, 190],
  parts: [160, 930],
  probe: [30, 640],
  rain: [60, 1200],
  reticle: [820, 930],
  reveal: [900, 1480],
} as const;

const PART_MS = 320;

export const DRAW_MS = 1480;

export const [REVEAL_MS] = PHASE_MS.reveal;

/** Where the drawing holds, its field alive, until the page has something to trace. */
export const [HOLD_MS] = PHASE_MS.parts;

const DOT = 1.6;
const ICON_DOT = 0.8;
const FIELD_GAP = 15;
const FLOW = 0.016;
const RETICLE_PAD = 5;
const GUIDE_REACH = 16;
const REVEAL_BAND = 0.6;

type Phase = readonly [number, number];

const clamp = (value: number) => Math.max(0, Math.min(1, value));

const within = ([from, to]: Phase, at: number) => clamp((at - from) / (to - from));

const smooth = (value: number) => value * value * (3 - 2 * value);

const easeOut = (value: number) => (value >= 1 ? 1 : 1 - 2 ** (-9 * value));

const mix = (from: number, to: number, share: number) => from + (to - from) * share;

const noise = (seed: number) => {
  const value = Math.sin(seed * 127.1 + 311.7) * 43_758.5453;

  return value - Math.floor(value);
};

/** `elapsed` is how far the drawing has got; `age` also counts the time it was held. */
interface Clock {
  age: number;
  elapsed: number;
}

export interface Sheet {
  context: CanvasRenderingContext2D;
  height: number;
  ink: string;
  font: string;
  paper: string;
  width: number;
}

/** Hides the whole page. */
export const drawCover = ({ context, height, paper, width }: Sheet) => {
  context.globalAlpha = 1;
  context.clearRect(0, 0, width, height);
  context.fillStyle = paper;
  context.fillRect(0, 0, width, height);
};

const eraseRevealed = ({ context, height, width }: Sheet, elapsed: number) => {
  const share = smooth(within(PHASE_MS.reveal, elapsed));

  if (share === 0) {
    return;
  }

  const band = height * REVEAL_BAND;
  const bottom = (height + band) * share;
  const edge = context.createLinearGradient(0, bottom - band, 0, bottom);

  for (const stop of [0, 0.25, 0.5, 0.75, 1]) {
    edge.addColorStop(stop, `rgb(0 0 0 / ${1 - smooth(stop)})`);
  }

  context.save();
  context.globalCompositeOperation = "destination-out";
  context.globalAlpha = 1;
  context.fillStyle = edge;
  context.fillRect(0, 0, width, height);
  context.restore();
};

const partProgress = ({ height }: Sheet, { box }: Part, elapsed: number) => {
  const spread = PHASE_MS.parts[1] - PHASE_MS.parts[0] - PART_MS;
  const start = PHASE_MS.parts[0] + spread * clamp(box.y / height);

  return clamp((elapsed - start) / PART_MS);
};

const drawDots = (context: CanvasRenderingContext2D, points: Points, size: number) => {
  for (const { x, y } of points) {
    context.fillRect(x - size / 2, y - size / 2, size, size);
  }
};

const drawStroke = (
  { context }: Sheet,
  points: Points,
  { elapsed, progress, size }: { elapsed: number; progress: number; size: number },
) => {
  if (progress <= 0) {
    return;
  }

  const count = Math.ceil(points.length * easeOut(progress));
  const flow = ((elapsed * FLOW) % 4.8) / 4.8;

  for (let index = 0; index < count; index += 1) {
    const from = points[index];
    const to = points[index + 1] ?? from;

    if (from && to) {
      const x = mix(from.x, to.x, flow);
      const y = mix(from.y, to.y, flow);
      context.fillRect(x - size / 2, y - size / 2, size, size);
    }
  }

  const head = points[count - 1];

  if (head && progress < 0.75 && size > ICON_DOT) {
    context.beginPath();
    context.arc(head.x, head.y, 2.2, 0, Math.PI * 2);
    context.fill();
  }
};

const drawField = (sheet: Sheet, { age, elapsed }: Clock, reticle: Box | null) => {
  const { context, width, height } = sheet;
  const resting = 0.2 * smooth(within(PHASE_MS.field, age));
  const raining = Math.sin(Math.PI * within(PHASE_MS.rain, elapsed));
  const probing = within(PHASE_MS.probe, age);
  const probeX = mix(-FIELD_GAP, width + FIELD_GAP, smooth(probing));
  const probeInk = probing > 0 && probing < 1 ? 0.8 : 0;

  for (let x = FIELD_GAP / 2; x < width; x += FIELD_GAP) {
    const column = Math.round(x / FIELD_GAP);
    const tail = 50 + 90 * noise(column * 1.91);
    const speed = 0.25 + 0.35 * noise(column * 7.13);
    const span = height + tail;
    const drop = (age * speed + noise(column * 3.71) * span) % span;
    const probe = probeInk * Math.exp(-(((x - probeX) / 14) ** 2));

    for (let y = FIELD_GAP / 2; y < height; y += FIELD_GAP) {
      const behind = drop - y;
      const rain = behind >= 0 && behind < tail ? (1 - behind / tail) ** 1.6 * raining * 0.7 : 0;

      const targeted =
        reticle !== null &&
        x > reticle.x &&
        x < reticle.x + reticle.w &&
        y > reticle.y &&
        y < reticle.y + reticle.h
          ? 0.5
          : 0;

      const lit = Math.max(rain, probe, targeted);
      const size = 1.5 + lit;
      context.globalAlpha = Math.max(resting, lit);
      context.fillRect(x - size / 2, y - size / 2, size, size);
    }
  }
};

const drawReticle = (sheet: Sheet, { x, y, w, h }: Box, label: string) => {
  const { context } = sheet;
  const arm = Math.min(7, w / 3, h / 3);
  context.beginPath();

  for (const [cornerX, cornerY, inX, inY] of [
    [x, y, arm, arm],
    [x + w, y, -arm, arm],
    [x + w, y + h, -arm, -arm],
    [x, y + h, arm, -arm],
  ] as const) {
    context.moveTo(cornerX, cornerY + inY);
    context.lineTo(cornerX, cornerY);
    context.lineTo(cornerX + inX, cornerY);
  }

  context.stroke();
  context.fillText(label.toUpperCase(), x, y - 4);
};

const drawKey = (sheet: Sheet, { x, y, w, h }: Box, progress: number) => {
  const { context } = sheet;
  const reach = GUIDE_REACH * easeOut(progress);

  for (const edge of [y, y + h]) {
    drawDots(context, linePoints(x - reach, edge, x, edge), 1.4);
    drawDots(context, linePoints(x + w, edge, x + w + reach, edge), 1.4);
  }

  for (const edge of [x, x + w]) {
    drawDots(context, linePoints(edge, y - reach, edge, y), 1.4);
    drawDots(context, linePoints(edge, y + h, edge, y + h + reach), 1.4);

    for (const corner of [y, y + h]) {
      context.strokeRect(edge - 2, corner - 2, 4, 4);
    }
  }

  const grown = easeOut(progress);
  context.fillText(`${Math.round(w * grown)} × ${Math.round(h * grown)}`, x, y - 5);
};

const reticleBox = (parts: Part[], elapsed: number) => {
  const targets = parts.filter(({ kind }) => kind !== "rule");
  const position = within(PHASE_MS.parts, elapsed) * Math.min(targets.length, 10);
  const stride = targets.length / Math.min(targets.length, 10);
  const to = targets[Math.floor(Math.floor(position) * stride)];
  const from = targets[Math.floor(Math.max(0, Math.floor(position) - 1) * stride)];

  if (!to || !from) {
    return null;
  }

  const share = easeOut(clamp((position % 1) * 2));

  return {
    box: {
      h: mix(from.box.h, to.box.h, share) + RETICLE_PAD * 2,
      w: mix(from.box.w, to.box.w, share) + RETICLE_PAD * 2,
      x: mix(from.box.x, to.box.x, share) - RETICLE_PAD,
      y: mix(from.box.y, to.box.y, share) - RETICLE_PAD,
    },
    label: `${to.kind} ${Math.round(to.box.w)}×${Math.round(to.box.h)}`,
  };
};

/** One frame: the dot field, every part as far as it is traced, then the dissolve into the page. */
export const drawFrame = (sheet: Sheet, parts: Part[], clock: Clock) => {
  const { context, font, ink } = sheet;
  const { elapsed } = clock;

  drawCover(sheet);
  context.fillStyle = ink;
  context.strokeStyle = ink;
  context.lineWidth = 1;
  context.font = `8px ${font}`;

  const reticle = elapsed < PHASE_MS.reticle[1] ? reticleBox(parts, elapsed) : null;
  drawField(sheet, clock, reticle?.box ?? null);

  for (const part of parts) {
    const progress = partProgress(sheet, part, elapsed);
    const size = part.kind === "icon" ? ICON_DOT : DOT;
    context.globalAlpha = part.kind === "rule" ? 0.5 : 0.75;

    for (const points of part.strokes) {
      drawStroke(sheet, points, { elapsed, progress, size });
    }

    if (part.key && progress > 0) {
      context.globalAlpha = 0.9;
      drawKey(sheet, part.box, progress);
    }
  }

  if (reticle) {
    context.globalAlpha =
      within([PHASE_MS.parts[0], PHASE_MS.parts[0] + 60], elapsed) *
      (1 - within(PHASE_MS.reticle, elapsed));
    drawReticle(sheet, reticle.box, reticle.label);
  }

  eraseRevealed(sheet, elapsed);
};
