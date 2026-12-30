export interface FoilSettings {
  brushSize: number;
  crumbs: number;
  foil: string;
  label: string;
  reduced: boolean;
  threshold: number;
}

export interface FoilPoint {
  x: number;
  y: number;
}

interface FoilOptions {
  crumbCanvas: HTMLCanvasElement;
  foilCanvas: HTMLCanvasElement;
  onReveal: () => void;
  onTip: (tip: FoilPoint | null) => void;
  settings: () => FoilSettings;
}

interface Crumb extends FoilPoint {
  age: number;
  corners: readonly number[];
  life: number;
  shade: string;
  size: number;
  spin: number;
  tumble: number;
  turn: number;
  underside: string;
  vx: number;
  vy: number;
}

interface Bristle {
  alpha: number;
  offset: number;
  width: number;
}

type Rgb = readonly [number, number, number];

const CELL = 6;
const GRAVITY = 1150;
const MAX_CRUMBS = 420;
const FLAKE_MS = 560;
const WHITE: Rgb = [255, 255, 255];
const BLACK: Rgb = [0, 0, 0];

export const CRUMB_ROOM = { bottom: 250, side: 56, top: 48 } as const;

const parseHex = (hex: string) => {
  const digits = hex.replace("#", "");
  const full = digits.length === 3 ? digits.replaceAll(/./gu, "$&$&") : digits;
  const value = Number.parseInt(full, 16) || 0;
  const rgb: Rgb = [Math.floor(value / 65_536) % 256, Math.floor(value / 256) % 256, value % 256];

  return rgb;
};

const mix = (from: Rgb, to: Rgb, amount: number) =>
  `rgb(${from.map((channel, index) => Math.round(channel + ((to[index] ?? 0) - channel) * amount)).join(" ")})`;

const between = (min: number, max: number) => min + Math.random() * (max - min);

const distanceToSegment = (point: FoilPoint, from: FoilPoint, to: FoilPoint) => {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = dx * dx + dy * dy;

  const t =
    length === 0
      ? 0
      : Math.max(0, Math.min(1, ((point.x - from.x) * dx + (point.y - from.y) * dy) / length));

  return Math.hypot(point.x - from.x - dx * t, point.y - from.y - dy * t);
};

const sweepPoint = (t: number, width: number, height: number) => {
  const pass = t < 0.5 ? t * 2 : 2 - t * 2;
  const wobble = Math.sin(t * 41) * 0.02;

  return {
    x: width * (0.07 + pass * 0.86 + wobble),
    y: height * (0.5 - 0.39 * Math.cos(t * Math.PI * 17 + (t < 0.5 ? 0 : 0.9))),
  };
};

const rollBristles = (radius: number) =>
  Array.from({ length: 14 }, () => ({
    alpha: between(0.4, 1),
    offset: (Math.random() < 0.5 ? -1 : 1) * between(0.7, 1.2) * radius,
    width: between(0.8, Math.max(1.6, radius * 0.2)),
  }));

const paintFoil = (
  context: CanvasRenderingContext2D,
  size: { height: number; width: number },
  { foil, label }: FoilSettings,
) => {
  const base = parseHex(foil);
  const gradient = context.createLinearGradient(0, 0, size.width, size.height);

  gradient.addColorStop(0, mix(base, WHITE, 0.45));
  gradient.addColorStop(0.2, mix(base, WHITE, 0.72));
  gradient.addColorStop(0.5, mix(base, WHITE, 0));
  gradient.addColorStop(0.8, mix(base, WHITE, 0.72));
  gradient.addColorStop(1, mix(base, WHITE, 0.45));

  context.globalCompositeOperation = "source-over";
  context.globalAlpha = 1;
  context.clearRect(0, 0, size.width, size.height);
  context.fillStyle = gradient;
  context.fillRect(0, 0, size.width, size.height);

  for (let x = 0; x < size.width; x += 4) {
    for (let y = 0; y < size.height; y += 4) {
      const roll = Math.random();

      if (roll > 0.5) {
        context.fillStyle = roll > 0.94 ? "rgb(255 255 255 / 0.28)" : "rgb(0 0 0 / 0.025)";
        context.fillRect(x, y, 2, 2);
      }
    }
  }

  context.save();
  context.font = `500 14px ${getComputedStyle(context.canvas).fontFamily}`;
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillStyle = "rgb(255 255 255 / 0.75)";
  context.fillText(label, size.width / 2, size.height / 2 + 1, size.width - 32);
  context.fillStyle = mix(base, BLACK, 0.56);
  context.fillText(label, size.width / 2, size.height / 2, size.width - 32);
  context.restore();
};

const fitCanvas = (canvas: HTMLCanvasElement, width: number, height: number) => {
  const density = Math.min(3, window.devicePixelRatio || 1);

  canvas.width = Math.round(width * density);
  canvas.height = Math.round(height * density);
  canvas.getContext("2d")?.setTransform(density, 0, 0, density, 0, 0);
};

export const createFoilEngine = ({
  crumbCanvas,
  foilCanvas,
  onReveal,
  onTip,
  settings,
}: FoilOptions) => {
  const context = foilCanvas.getContext("2d");
  const crumbContext = crumbCanvas.getContext("2d");
  const size = { height: 0, width: 0 };
  let columns = 0;
  let cleared = new Uint8Array(0);
  let clearedCount = 0;
  let crumbs: Crumb[] = [];
  let bristles: Bristle[] = [];
  let last: FoilPoint | null = null;
  let isRevealed = false;
  let sweep: { duration: number; elapsed: number } | null = null;
  let flake: { elapsed: number; origin: FoilPoint } | null = null;
  let frame = 0;
  let previous = 0;

  const cellCenter = (index: number) => ({
    x: ((index % columns) + 0.5) * CELL,
    y: (Math.floor(index / columns) + 0.5) * CELL,
  });

  const spawnCrumb = (at: FoilPoint, push: FoilPoint) => {
    if (crumbs.length >= MAX_CRUMBS) {
      return;
    }

    const base = parseHex(settings().foil);

    crumbs.push({
      age: 0,
      corners: Array.from({ length: 5 }, () => between(0.55, 1)),
      life: between(0.7, 1.25),
      shade: mix(base, BLACK, between(0.02, 0.2)),
      size: between(1.4, 3.6),
      spin: between(-9, 9),
      tumble: between(0, Math.PI * 2),
      turn: between(0, Math.PI * 2),
      underside: mix(base, BLACK, between(0.3, 0.42)),
      vx: push.x + between(-70, 70),
      vy: push.y + between(-150, 10),
      x: at.x + between(-3, 3),
      y: at.y + between(-3, 3),
    });
  };

  const clearCells = (
    isInside: (center: FoilPoint) => boolean,
    chance: number,
    push: FoilPoint,
  ) => {
    for (const [index, done] of cleared.entries()) {
      if (done === 0) {
        const center = cellCenter(index);

        if (isInside(center)) {
          cleared[index] = 1;
          clearedCount += 1;

          if (Math.random() < chance * settings().crumbs) {
            spawnCrumb(center, push);
          }
        }
      }
    }
  };

  const strokeFoil = (from: FoilPoint, to: FoilPoint) => {
    if (!context) {
      return;
    }

    const radius = settings().brushSize / 2;
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const length = Math.hypot(dx, dy) || 1;

    context.globalCompositeOperation = "destination-out";
    context.lineCap = "round";
    context.lineWidth = radius * 1.7;
    context.beginPath();
    context.moveTo(from.x, from.y);
    context.lineTo(to.x + 0.01, to.y);
    context.stroke();

    for (const bristle of bristles.filter(() => Math.random() < 0.7)) {
      const offsetX = (-dy / length) * bristle.offset;
      const offsetY = (dx / length) * bristle.offset;

      context.globalAlpha = bristle.alpha;
      context.lineWidth = bristle.width;
      context.beginPath();
      context.moveTo(from.x + offsetX, from.y + offsetY);
      context.lineTo(to.x + offsetX, to.y + offsetY);
      context.stroke();
    }

    context.globalAlpha = 1;
    clearCells((center) => distanceToSegment(center, from, to) < radius, 0.3, {
      x: Math.max(-160, Math.min(160, dx * 9)),
      y: Math.max(-120, Math.min(60, dy * 5)),
    });
  };

  const finish = (origin: FoilPoint) => {
    isRevealed = true;
    sweep = null;
    last = null;
    onTip(null);

    if (settings().reduced) {
      foilCanvas.style.opacity = "0";
    } else {
      flake = { elapsed: 0, origin };
    }

    onReveal();
  };

  const stepFlake = (delta: number) => {
    if (!flake || !context) {
      return;
    }

    flake.elapsed += delta * 1000;

    const { origin } = flake;
    const t = Math.min(1, flake.elapsed / FLAKE_MS);
    const reach = Math.hypot(size.width, size.height) * (0.06 + 0.94 * t * t);

    context.globalCompositeOperation = "destination-out";
    context.beginPath();
    context.arc(origin.x, origin.y, reach, 0, Math.PI * 2);
    context.fill();

    for (let index = 0; index < 46; index += 1) {
      const angle = between(0, Math.PI * 2);
      const out = reach + between(0, 14);

      context.beginPath();
      context.arc(
        origin.x + Math.cos(angle) * out,
        origin.y + Math.sin(angle) * out,
        between(2, 9),
        0,
        Math.PI * 2,
      );
      context.fill();
    }

    clearCells((center) => Math.hypot(center.x - origin.x, center.y - origin.y) < reach, 0.34, {
      x: 0,
      y: -60,
    });

    if (t >= 1) {
      context.clearRect(0, 0, size.width, size.height);
      flake = null;
    }
  };

  const drawCrumbs = (delta: number) => {
    if (!crumbContext) {
      return;
    }

    const width = size.width + CRUMB_ROOM.side * 2;
    const height = size.height + CRUMB_ROOM.top + CRUMB_ROOM.bottom;

    crumbContext.clearRect(0, 0, width, height);
    crumbs = crumbs.filter((crumb) => crumb.age < crumb.life);

    for (const crumb of crumbs) {
      const drag = 1 - Math.min(1, delta * 1.6);

      crumb.age += delta;
      crumb.vx *= drag;
      crumb.vy = crumb.vy * drag + GRAVITY * delta * (0.55 + crumb.size * 0.12);
      crumb.x += crumb.vx * delta;
      crumb.y += crumb.vy * delta;
      crumb.turn += crumb.spin * delta;
      crumb.tumble += crumb.spin * 1.4 * delta;

      const flip = Math.cos(crumb.tumble);

      crumbContext.save();
      crumbContext.globalAlpha = Math.min(1, (crumb.life - crumb.age) * 3.5);
      crumbContext.translate(crumb.x + CRUMB_ROOM.side, crumb.y + CRUMB_ROOM.top);
      crumbContext.rotate(crumb.turn);
      crumbContext.scale(1, Math.abs(flip) < 0.2 ? 0.2 : flip);
      crumbContext.fillStyle = flip > 0 ? crumb.shade : crumb.underside;
      crumbContext.beginPath();

      for (const [index, corner] of crumb.corners.entries()) {
        const angle = (index / crumb.corners.length) * Math.PI * 2;

        crumbContext.lineTo(
          Math.cos(angle) * crumb.size * corner * 1.3,
          Math.sin(angle) * crumb.size * corner,
        );
      }

      crumbContext.fill();
      crumbContext.restore();
    }
  };

  const scratchTo = (point: FoilPoint) => {
    if (isRevealed) {
      return;
    }

    strokeFoil(last ?? point, point);
    last = point;

    if (clearedCount / Math.max(1, cleared.length) >= settings().threshold) {
      finish(point);
    }
  };

  const stepSweep = (delta: number) => {
    if (!sweep) {
      return;
    }

    sweep.elapsed += delta * 1000;

    const t = Math.min(1, sweep.elapsed / sweep.duration);
    const from = Math.max(0, (sweep.elapsed - delta * 1000) / sweep.duration);

    for (let index = 1; index <= 4; index += 1) {
      scratchTo(sweepPoint(from + ((t - from) * index) / 4, size.width, size.height));
    }

    if (last) {
      onTip(last);

      if (t >= 1) {
        finish(last);
      }
    }
  };

  const tick = (now: number) => {
    const delta = Math.min(0.04, (now - previous) / 1000);

    previous = now;
    stepSweep(delta);
    stepFlake(delta);
    drawCrumbs(delta);
    frame = sweep || flake || crumbs.length > 0 ? requestAnimationFrame(tick) : 0;
  };

  const wake = () => {
    if (frame === 0) {
      previous = performance.now();
      frame = requestAnimationFrame(tick);
    }
  };

  const lay = () => {
    size.width = foilCanvas.clientWidth;
    size.height = foilCanvas.clientHeight;
    columns = Math.ceil(size.width / CELL);
    cleared = new Uint8Array(columns * Math.ceil(size.height / CELL));
    clearedCount = 0;
    crumbs = [];
    last = null;
    flake = null;
    isRevealed = false;

    if (sweep) {
      sweep.elapsed = 0;
    }

    fitCanvas(foilCanvas, size.width, size.height);
    fitCanvas(
      crumbCanvas,
      size.width + CRUMB_ROOM.side * 2,
      size.height + CRUMB_ROOM.top + CRUMB_ROOM.bottom,
    );
    foilCanvas.style.opacity = "1";

    if (context) {
      paintFoil(context, size, settings());
    }
  };

  const cancel = () => {
    if (sweep) {
      sweep = null;
      last = null;
      onTip(null);
    }
  };

  return {
    begin: (point: FoilPoint) => {
      sweep = null;
      last = null;
      bristles = rollBristles(settings().brushSize / 2);
      scratchTo(point);
      wake();
    },
    cancel,
    destroy: () => {
      cancelAnimationFrame(frame);
    },
    end: () => {
      last = null;
    },
    isRevealed: () => isRevealed,
    lay,
    move: (point: FoilPoint) => {
      if (last) {
        scratchTo(point);
        wake();
      }
    },
    reveal: (duration: number) => {
      if (isRevealed || sweep) {
        return;
      }

      if (settings().reduced || duration <= 0) {
        finish({ x: size.width / 2, y: size.height / 2 });
      } else {
        bristles = rollBristles(settings().brushSize / 2);
        last = null;
        sweep = { duration, elapsed: 0 };
      }

      wake();
    },
  };
};

export type FoilEngine = ReturnType<typeof createFoilEngine>;
