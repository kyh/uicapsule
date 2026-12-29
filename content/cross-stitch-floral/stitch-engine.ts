import type { Layout, Pattern, Point, StitchMethod, StitchPlan } from "./pattern";
import { planStitches } from "./pattern";
import type { Leg } from "./thread-art";
import {
  VARIANTS,
  drawCloth,
  drawGlint,
  drawLeg,
  drawNeedle,
  drawThread,
  legEnds,
  needleEye,
  tone,
} from "./thread-art";

export interface StitchSettings {
  cloth: string;
  /** Prints the pattern faintly on the cloth, under the thread. */
  guide: boolean;
  grid: boolean;
  method: StitchMethod;
  needle: boolean;
  /** Whole crosses per second at full speed. */
  pace: number;
  /** Swaps motifs with a fade instead of sewing them. */
  still: boolean;
  sheen: number;
  strands: number;
  thickness: number;
}

export interface Placement {
  cell: number;
  height: number;
  layout: Layout;
  origin: Point;
  ratio: number;
  width: number;
}

type Phase = "sewn" | "unpicking" | "sewing";

interface Piece {
  id: string;
  progress: number;
  phase: Phase;
  plan: StitchPlan;
  onSewn?: () => void;
}

interface Knot extends Point {
  px: number;
  py: number;
}

const UNPICK_RATE = 2.6;
const RAMP_LEGS = 26;
const FADED = 0.1;
const ROPE_KNOTS = 18;
const NEEDLE_ANGLE = 0.86;
const LIGHT_REACH = 17;
const SWEEP_SECONDS = 1.1;
const MAX_STEP = 1 / 30;

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

const approach = (value: number, target: number, rate: number, dt: number) =>
  target + (value - target) * Math.exp(-rate * dt);

export const createStitchEngine = (cloth: HTMLCanvasElement, work: HTMLCanvasElement) => {
  const clothContext = cloth.getContext("2d");
  const workContext = work.getContext("2d");
  const sprites = new Map<string, HTMLCanvasElement>();
  const pieces = new Map<string, Piece>();
  const shown = new Map<string, number>();

  let pattern: Pattern | null = null;
  let settings: StitchSettings | null = null;
  let placement: Placement | null = null;
  let isolated: string | null = null;
  let loaded = "";
  let pointer: Point | null = null;
  let errand: Point | null = null;
  let sweep = 1;
  let clock = 0;
  let lift = 0;
  let last = 0;
  let frame = 0;
  let restless = 0;
  let isPlaced = false;
  let isDestroyed = false;

  const tip: Knot = { px: 0, py: 0, x: 0, y: 0 };
  const speed: Point = { x: 0, y: 0 };
  let rope: Knot[] = [];

  const threadColor = (key: string) => pattern?.threads[key]?.color ?? "#888888";

  const sprite = (key: string, leg: Leg, variant: number) => {
    const name = `${key}:${leg}:${variant}`;
    const cached = sprites.get(name);

    if (cached) {
      return cached;
    }

    const { cell, ratio } = placement ?? { cell: 1, ratio: 1 };
    const canvas = document.createElement("canvas");
    canvas.width = Math.ceil(cell * 2 * ratio);
    canvas.height = canvas.width;
    const context = canvas.getContext("2d");

    if (context && settings) {
      context.scale(ratio, ratio);
      context.translate(cell / 2, cell / 2);

      const geometry = {
        cell,
        leg,
        strands: settings.strands,
        thickness: settings.thickness,
        variant,
      };

      if (key === "glint") {
        drawGlint(context, geometry);
      } else {
        drawLeg(context, { ...geometry, color: threadColor(key), grow: 1 });
      }
    }

    sprites.set(name, canvas);

    return canvas;
  };

  const pieceOrigin = (id: string) => {
    const at = placement?.layout.motifs[id];

    if (!(at && placement)) {
      return null;
    }

    return {
      x: placement.origin.x + at.x * placement.cell,
      y: placement.origin.y + at.y * placement.cell,
    };
  };

  const paintCloth = () => {
    if (!(clothContext && placement && settings)) {
      return;
    }

    const { cell, ratio } = placement;
    clothContext.setTransform(ratio, 0, 0, ratio, 0, 0);
    drawCloth(clothContext, { ...placement, color: settings.cloth, grid: settings.grid });

    if (!settings.guide) {
      return;
    }

    for (const piece of pieces.values()) {
      const origin = pieceOrigin(piece.id);

      for (const stitch of origin ? piece.plan.stitches : []) {
        clothContext.fillStyle = tone(threadColor(stitch.thread), 0, 0.2);
        clothContext.fillRect(
          (origin?.x ?? 0) + (stitch.column + 0.08) * cell,
          (origin?.y ?? 0) + (stitch.row + 0.08) * cell,
          cell * 0.84,
          cell * 0.84,
        );
      }
    }
  };

  const overlap = () => Math.max(1, (settings?.pace ?? 1) * 0.2);

  const pieceEnd = (piece: Piece) => piece.plan.legs.length + overlap();

  const legGrowth = (piece: Piece, order: number) =>
    piece.phase === "sewn" ? 1 : clamp((piece.progress - order) / overlap(), 0, 1);

  const working = () => {
    let current: Piece | null = null;

    for (const piece of pieces.values()) {
      if (piece.phase !== "sewn") {
        current = piece;
      }
    }

    return current;
  };

  const workingHole = (piece: Piece) => {
    const { legs } = piece.plan;
    const index = clamp(Math.floor(piece.progress - overlap() / 2), 0, legs.length - 1);
    const step = legs[index];
    const origin = pieceOrigin(piece.id);

    if (!(step && origin && placement)) {
      return null;
    }

    const [from, to] = legEnds(step.leg);
    const along = legGrowth(piece, index);
    const { cell } = placement;

    return {
      thread: step.stitch.thread,
      x: origin.x + (step.stitch.column + from.x + (to.x - from.x) * along) * cell,
      y: origin.y + (step.stitch.row + from.y + (to.y - from.y) * along) * cell,
    };
  };

  const stepPiece = (piece: Piece, dt: number) => {
    if (piece.phase === "sewn" || !settings) {
      return;
    }

    const total = piece.plan.legs.length;
    const end = pieceEnd(piece);

    if (settings.still) {
      piece.progress += (piece.phase === "sewing" ? 1 : -1) * end * dt * 6;
    } else if (piece.phase === "unpicking") {
      piece.progress -= settings.pace * 2 * UNPICK_RATE * dt;
    } else {
      const ramp = Math.min(piece.progress, total - piece.progress) / RAMP_LEGS;
      piece.progress += settings.pace * 2 * dt * clamp(ramp * ramp, 0.12, 1);
    }

    if (piece.phase === "unpicking" && piece.progress <= 0) {
      piece.phase = "sewing";
      piece.progress = 0;
    } else if (piece.phase === "sewing" && piece.progress >= end) {
      piece.phase = "sewn";
      const { onSewn } = piece;
      delete piece.onSewn;
      onSewn?.();
    }
  };

  const stepNeedle = (dt: number, hole: Point | null) => {
    if (!placement) {
      return false;
    }

    const { cell, layout, origin } = placement;
    const rest = { x: origin.x + layout.needle.x * cell, y: origin.y + layout.needle.y * cell };
    const target = pointer ?? hole ?? errand ?? rest;

    if (pointer || !isPlaced) {
      speed.x = 0;
      speed.y = 0;
      tip.x = target.x;
      tip.y = target.y;
      isPlaced = true;
    } else {
      const stiffness = hole ? 420 : 90;
      const damping = 2 * Math.sqrt(stiffness) * (hole ? 0.9 : 0.82);
      speed.x += ((target.x - tip.x) * stiffness - speed.x * damping) * dt;
      speed.y += ((target.y - tip.y) * stiffness - speed.y * damping) * dt;
      tip.x += speed.x * dt;
      tip.y += speed.y * dt;
    }

    const stab = hole ? 0.32 + 0.32 * Math.sin(clock * 24) : 0;
    const raised = pointer && !hole ? 0.5 : stab;
    const travelling = Math.min(1, Math.hypot(speed.x, speed.y) / 500) * (hole ? 0 : 0.8);
    lift = approach(lift, Math.max(raised, travelling), 26, dt);

    return (
      Boolean(hole) ||
      Math.hypot(target.x - tip.x, target.y - tip.y) > 0.3 ||
      Math.hypot(speed.x, speed.y) > 2
    );
  };

  const needleLength = () => clamp((placement?.cell ?? 10) * 6.4, 46, 84);

  const stepRope = (dt: number, hole: Point | null) => {
    if (!placement) {
      return 0;
    }

    const eye = needleEye({ angle: NEEDLE_ANGLE, length: needleLength(), tip });

    if (rope.length === 0) {
      rope = Array.from({ length: ROPE_KNOTS }, (_, index) => {
        const x = eye.x + index * placementCell() * 0.3;
        const y = eye.y + Math.sin(index * 0.5) * placementCell() * 0.8;

        return { px: x, py: y, x, y };
      });
    }

    const span = hole ? Math.hypot(hole.x - eye.x, hole.y - eye.y) : 0;
    const segment = Math.max(placementCell() * 9, span * 1.12) / (ROPE_KNOTS - 1);
    let energy = 0;

    for (const knot of rope) {
      const vx = (knot.x - knot.px) * 0.9;
      const vy = (knot.y - knot.py) * 0.9;
      knot.px = knot.x;
      knot.py = knot.y;
      knot.x += vx;
      knot.y += vy + (hole ? 420 : 160) * dt * dt;
      energy += Math.abs(vx) + Math.abs(vy);
    }

    for (let pass = 0; pass < 14; pass += 1) {
      const [head] = rope;
      const tail = rope.at(-1);

      if (head) {
        head.x = eye.x;
        head.y = eye.y;
      }

      if (tail && hole) {
        tail.x = hole.x;
        tail.y = hole.y;
      }

      for (const [index, knot] of rope.entries()) {
        const next = rope[index + 1];

        if (next) {
          const dx = next.x - knot.x;
          const dy = next.y - knot.y;
          const distance = Math.hypot(dx, dy) || 1;
          const pull = ((distance - segment) / distance) * 0.5;
          knot.x += dx * pull;
          knot.y += dy * pull;
          next.x -= dx * pull;
          next.y -= dy * pull;
        }
      }
    }

    return energy;
  };

  const placementCell = () => placement?.cell ?? 10;

  const glintAlpha = (x: number, y: number, leg: Leg) => {
    if (!(settings && placement)) {
      return 0;
    }

    const { cell } = placement;
    const dx = (tip.x - x) / cell;
    const dy = (tip.y - y) / cell;
    const distance = Math.hypot(dx, dy);
    const falloff = Math.exp(-((distance / LIGHT_REACH) ** 2));
    const across = Math.abs((dx + (leg === 0 ? dy : -dy)) * Math.SQRT1_2) / (distance || 1);

    return settings.sheen * falloff * (0.12 + 0.88 * across ** 3) * 0.8;
  };

  const sweepAlpha = (x: number, y: number, thread: string) => {
    if (sweep >= 1 || thread !== isolated || !placement) {
      return 0;
    }

    const reach = placement.width + placement.height;
    const front = sweep * 1.3 - 0.15;
    const offset = ((x + y) / reach - front) / 0.07;

    return Math.exp(-(offset * offset)) * 0.95;
  };

  const paintLegs = (context: CanvasRenderingContext2D, piece: Piece, leg: Leg) => {
    const origin = pieceOrigin(piece.id);

    if (!(origin && settings && placement)) {
      return;
    }

    const { cell } = placement;
    const isFading = settings.still && piece.phase !== "sewn";
    const fade = isFading ? clamp(piece.progress / pieceEnd(piece), 0, 1) : 1;

    for (const stitch of piece.plan.stitches) {
      const grow = isFading ? 1 : legGrowth(piece, stitch.order[leg]);
      const alpha = (shown.get(stitch.thread) ?? 1) * fade;

      if (grow > 0 && alpha > 0.01) {
        const x = origin.x + stitch.column * cell;
        const y = origin.y + stitch.row * cell;
        const variant = (stitch.column * 5 + stitch.row * 3 + leg) % VARIANTS;
        context.globalAlpha = alpha;

        if (grow < 1) {
          context.save();
          context.translate(x, y);
          drawLeg(context, {
            cell,
            color: threadColor(stitch.thread),
            grow,
            leg,
            strands: settings.strands,
            thickness: settings.thickness,
            variant,
          });
          context.restore();
        } else {
          const half = cell / 2;
          context.drawImage(
            sprite(stitch.thread, leg, variant),
            x - half,
            y - half,
            cell * 2,
            cell * 2,
          );

          const glint = Math.max(
            glintAlpha(x + half, y + half, leg),
            sweepAlpha(x + half, y + half, stitch.thread),
          );

          if (glint > 0.03) {
            context.globalAlpha = alpha * Math.min(1, glint);
            context.drawImage(
              sprite("glint", leg, variant),
              x - half,
              y - half,
              cell * 2,
              cell * 2,
            );
          }
        }
      }
    }

    context.globalAlpha = 1;
  };

  const paintWork = (isResting: boolean) => {
    if (!(workContext && placement && settings)) {
      return;
    }

    const { cell, height, ratio, width } = placement;
    workContext.setTransform(ratio, 0, 0, ratio, 0, 0);
    workContext.clearRect(0, 0, width, height);

    for (const piece of pieces.values()) {
      paintLegs(workContext, piece, 0);
      paintLegs(workContext, piece, 1);
    }

    if (!settings.needle || settings.still) {
      return;
    }

    const needle = { angle: NEEDLE_ANGLE, length: needleLength(), tip };

    drawThread(workContext, rope, {
      color: threadColor(loaded),
      width: clamp(cell * 0.2, 1.4, 3),
    });

    drawNeedle(workContext, { ...needle, lift, parked: isResting });
  };

  const stepFade = (dt: number) => {
    let isFading = false;

    for (const [key, value] of shown) {
      const target = isolated === null || isolated === key ? 1 : FADED;
      const next = settings?.still === true ? target : approach(value, target, 11, dt);
      const isSettled = Math.abs(next - target) < 0.004;
      shown.set(key, isSettled ? target : next);
      isFading ||= !isSettled;
    }

    return isFading;
  };

  const stepSewing = (dt: number) => {
    for (const piece of pieces.values()) {
      stepPiece(piece, dt);
    }

    const active = settings?.still === true ? null : working();
    const hole = active ? workingHole(active) : null;

    if (hole) {
      loaded = hole.thread;
    }

    return hole;
  };

  const tick = (now: number) => {
    frame = 0;

    if (!(placement && settings)) {
      return;
    }

    const dt = Math.min(MAX_STEP, last === 0 ? 1 / 60 : (now - last) / 1000);
    last = now;
    clock += dt;

    const hole = stepSewing(dt);
    const isFading = stepFade(dt);

    sweep = Math.min(1, sweep + dt / SWEEP_SECONDS);

    const isMoving = stepNeedle(dt, hole);
    const energy = stepRope(dt, hole);
    const isHeld = [pointer, hole, errand].some((point) => point !== null);
    paintWork(!(isHeld || isMoving));

    const isBusy = isFading || isMoving || Boolean(working()) || sweep < 1 || energy > 0.6;
    restless = isBusy ? 20 : restless - 1;

    if (restless > 0 && !document.hidden) {
      frame = requestAnimationFrame(tick);
    } else {
      last = 0;
    }
  };

  const wake = () => {
    restless = 20;

    if (frame === 0 && !document.hidden && !isDestroyed) {
      frame = requestAnimationFrame(tick);
    }
  };

  document.addEventListener("visibilitychange", wake);

  return {
    configure: (nextPattern: Pattern, next: StitchSettings) => {
      const isNewPlan =
        nextPattern.motifs !== pattern?.motifs ||
        nextPattern.threads !== pattern.threads ||
        next.method !== settings?.method;

      pattern = nextPattern;
      settings = next;
      sprites.clear();

      if (isNewPlan) {
        const waiting = [...pieces.values()].flatMap(({ onSewn }) => onSewn ?? []);
        pieces.clear();

        for (const motif of nextPattern.motifs) {
          const plan = planStitches(motif.chart, nextPattern.threads, next.method);
          pieces.set(motif.id, { id: motif.id, phase: "sewn", plan, progress: 0 });
        }

        shown.clear();

        for (const key of Object.keys(nextPattern.threads)) {
          shown.set(key, isolated === null || isolated === key ? 1 : FADED);
        }

        loaded = nextPattern.legends[0]?.threads[2] ?? Object.keys(nextPattern.threads)[0] ?? "";

        for (const onSewn of waiting) {
          onSewn();
        }
      }

      paintCloth();
      wake();
    },
    destroy: () => {
      isDestroyed = true;
      cancelAnimationFrame(frame);
      document.removeEventListener("visibilitychange", wake);
    },
    isolate: (key: string | null) => {
      if (isolated === key) {
        return;
      }

      isolated = key;

      if (key !== null) {
        loaded = key;
        sweep = 0;
      }

      wake();
    },
    point: (next: Point | null) => {
      pointer = next;

      if (next) {
        errand = null;
      }

      wake();
    },
    resize: (next: Placement) => {
      const isRescaled = next.cell !== placement?.cell || next.ratio !== placement.ratio;
      placement = next;

      for (const canvas of [cloth, work]) {
        canvas.width = Math.round(next.width * next.ratio);
        canvas.height = Math.round(next.height * next.ratio);
      }

      if (isRescaled) {
        sprites.clear();
      }

      rope = [];
      isPlaced = false;
      paintCloth();
      wake();
    },
    restitch: (id: string, onSewn?: () => void) => {
      const piece = pieces.get(id);

      if (!piece) {
        return;
      }

      if (piece.phase === "sewn") {
        piece.progress = pieceEnd(piece);
      }

      piece.phase = piece.phase === "unpicking" ? "sewing" : "unpicking";

      if (onSewn) {
        piece.onSewn = onSewn;
      }

      pieces.delete(id);
      pieces.set(id, piece);
      wake();
    },
    visit: (next: Point | null) => {
      errand = next;
      wake();
    },
  };
};

export type StitchEngine = ReturnType<typeof createStitchEngine>;
