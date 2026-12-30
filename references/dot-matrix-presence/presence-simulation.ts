import { HISTORY, HISTORY_RATE, clamp, hash, sampleField } from "./presence-fields";
import type { PresenceFrame, PresenceState } from "./presence-fields";
import { SPRITE_LEVELS } from "./ring-sprites";
import type { RingSprites } from "./ring-sprites";

const BLINK_S = 0.26;
const RIPPLE_S = 0.95;
const RIPPLE_SPEED = 2.9;

interface Front {
  at: number;
  state: PresenceState;
  x: number;
  y: number;
}

export interface Point {
  x: number;
  y: number;
}

export const createSimulation = (state: PresenceState) => {
  const fronts: Front[] = [{ at: Number.NEGATIVE_INFINITY, state, x: 0, y: 0 }];
  const pointer: Point | null = null;

  return {
    attendedUntil: 0,
    blinkAt: 2.2,
    clock: 0,
    fronts,
    glances: 0,
    history: new Float32Array(HISTORY),
    historyHead: 0,
    historyLag: 0,
    level: 0,
    levels: new Float32Array(0),
    nextGlanceAt: 0.8,
    phase: 0,
    readoutAt: 0,
    ripple: { at: Number.NEGATIVE_INFINITY, x: 0, y: 0 },
    target: { x: 0, y: 0 },
    touching: pointer,
  };
};

export type Simulation = Omit<ReturnType<typeof createSimulation>, "touching"> & {
  touching: Point | null;
};

export const lidOpening = (sinceBlink: number) => {
  if (sinceBlink < 0 || sinceBlink > BLINK_S) {
    return 1;
  }

  return Math.max(0.07, Math.abs(1 - (2 * sinceBlink) / BLINK_S) ** 1.5);
};

export const advanceBlink = (sim: Simulation) => {
  if (sim.clock > sim.blinkAt + BLINK_S) {
    sim.blinkAt = sim.clock + 1.6 + hash(sim.clock) * 3;
  }
};

export const advanceVoice = (sim: Simulation, dt: number, spoken: number) => {
  sim.level += (spoken - sim.level) * (1 - Math.exp(-dt * 26));
  sim.historyLag += dt * HISTORY_RATE;

  while (sim.historyLag >= 1) {
    sim.historyLag -= 1;
    sim.historyHead = (sim.historyHead + 1) % HISTORY;
    sim.history[sim.historyHead] = sim.level;
  }
};

export const advanceGlance = (sim: Simulation, state: PresenceState) => {
  if (sim.clock < sim.nextGlanceAt) {
    return;
  }

  sim.glances += 1;
  const roll = hash(sim.glances);
  const away = state === "speaking" ? 0.35 : 1;
  const angle = hash(sim.glances + 40) * Math.PI * 2;
  const reach = roll < 0.25 ? 0 : (0.45 + 0.5 * roll) * away;
  sim.target = { x: Math.cos(angle) * reach, y: Math.sin(angle) * reach * 0.8 };
  sim.nextGlanceAt = sim.clock + 0.8 + hash(sim.glances + 80) * 1.5;
};

const stateAt = (sim: Simulation, x: number, y: number, frontSpeed: number) => {
  for (let index = sim.fronts.length - 1; index > 0; index -= 1) {
    const front = sim.fronts[index];

    if (front !== undefined) {
      const travelled = (sim.clock - front.at) * frontSpeed;
      const lead = travelled - Math.hypot(x - front.x, y - front.y);

      if (lead > 0) {
        return { edge: lead < 0.14, state: front.state };
      }
    }
  }

  return { edge: false, state: sim.fronts[0]?.state ?? "idle" };
};

interface PaintOptions {
  columns: number;
  context: CanvasRenderingContext2D;
  dt: number;
  frame: PresenceFrame;
  frontSpeed: number;
  height: number;
  settled: boolean;
  sim: Simulation;
  sprites: RingSprites;
  width: number;
}

const rippleAt = (sim: Simulation, x: number, y: number) => {
  const age = sim.clock - sim.ripple.at;

  if (age > RIPPLE_S) {
    return 0;
  }

  const crest = Math.abs(Math.hypot(x - sim.ripple.x, y - sim.ripple.y) - age * RIPPLE_SPEED);

  return crest < 0.07 ? (1 - age / RIPPLE_S) * 0.9 : 0;
};

const touchedAt = ({ touching }: Simulation, x: number, y: number, reach: number) =>
  touching !== null && Math.max(Math.abs(x - touching.x), Math.abs(y - touching.y)) <= reach
    ? 0.55
    : 0;

export const paintMatrix = (options: PaintOptions) => {
  const { columns, context, dt, frame, frontSpeed, height, settled, sim, sprites, width } = options;
  const { canvas: sheet, extent } = sprites;
  const cell = width / columns;
  const rows = Math.max(1, Math.floor(height / cell + 0.05));
  const top = (height - rows * cell) / 2;
  const half = Math.min(width, height) / 2;
  const rise = 1 - Math.exp(-dt * 34);
  const fall = 1 - Math.exp(-dt * 13);
  let lit = 0;

  if (sim.levels.length !== columns * rows) {
    sim.levels = new Float32Array(columns * rows);
  }

  context.clearRect(0, 0, width, height);

  for (let index = 0; index < columns * rows; index += 1) {
    const left = ((index % columns) + 0.5) * cell;
    const down = top + (Math.floor(index / columns) + 0.5) * cell;
    const x = (left - width / 2) / half;
    const y = (down - height / 2) / half;
    const local = stateAt(sim, x, y, frontSpeed);

    const goal = Math.max(
      sampleField(local.state, x, y, frame),
      local.edge ? 0.4 : 0,
      settled ? 0 : rippleAt(sim, x, y),
      touchedAt(sim, x, y, cell / 2 / half),
    );

    const from = sim.levels[index] ?? 0;
    const value = from + (goal - from) * (goal > from ? rise : fall);

    sim.levels[index] = value;
    lit += value > 0.5 ? 1 : 0;

    context.drawImage(
      sheet,
      Math.round(clamp(value) * SPRITE_LEVELS) * extent,
      0,
      extent,
      extent,
      left - extent / 2,
      down - extent / 2,
      extent,
      extent,
    );
  }

  return { lit, rows };
};
