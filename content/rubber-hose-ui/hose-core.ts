export const TAU = Math.PI * 2;
export const INK = "#251d16";
export const FPS = 24;
export const FACE = '"Hose Hand", "Patrick Hand", "Comic Sans MS", "Chalkboard SE", cursive';

const BPS = 2.1;

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export const ease = {
  back: (t: number) => 1 + 2.70158 * (t - 1) ** 3 + 1.70158 * (t - 1) ** 2,
  inOut: (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2),
  out: (t: number) => 1 - (1 - t) ** 3,
};

export const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43_758.5453;

  return s - Math.floor(s);
};

export const beat = (t: number, ph = 0) => Math.abs(Math.sin(Math.PI * (t * BPS + ph)));

export const ring = (k: number, life = 14, w = 0.95, d = 3.4) =>
  k < 0 || k > life ? 0 : Math.exp(-k / d) * Math.cos(k * w);

type Frame = (t: number, dt: number) => void;

const frames = new Set<Frame>();
let now = 0;
let raf = 0;
let last = -1;
let speed = 1;

const tick = (ms: number) => {
  raf = 0;
  const t = ms / 1000;
  const dt = last < 0 ? 0 : Math.min(0.05, Math.max(0, t - last)) * speed;

  last = t;
  now += dt;

  for (const frame of frames) {
    frame(now, dt);
  }

  if (frames.size > 0) {
    raf = requestAnimationFrame(tick);
  } else {
    last = -1;
  }
};

export const hoseNow = () => now;

/** Scales the shared clock: 1 is the original 24-drawings-a-second timing. */
export const setHoseSpeed = (next: number) => {
  speed = clamp(next, 0, 4);
};

export const onHoseFrame = (frame: Frame) => {
  frames.add(frame);

  if (!raf) {
    raf = requestAnimationFrame(tick);
  }

  return () => {
    frames.delete(frame);
  };
};

let calmQuery: MediaQueryList | null = null;

export const isCalm = () => {
  if (!calmQuery && "matchMedia" in globalThis) {
    calmQuery = matchMedia("(prefers-reduced-motion: reduce)");
  }

  return calmQuery?.matches ?? false;
};

export type ArtName =
  | "balloon"
  | "bird-0"
  | "bird-1"
  | "bop-0"
  | "bop-1"
  | "bop-2"
  | "box-0"
  | "box-1"
  | "bulb-0"
  | "bulb-1"
  | "check"
  | "drop"
  | "fist"
  | "glove"
  | "knuckle"
  | "note"
  | "palm"
  | "pen"
  | "puff"
  | "radio-0"
  | "radio-1"
  | "sfx-bop"
  | "sfx-click"
  | "sfx-ding"
  | "sfx-phew"
  | "sfx-pop"
  | "sfx-splat"
  | "sfx-toot"
  | "sfx-tweet"
  | "shoe"
  | "spark"
  | "star-0"
  | "star-1"
  | "tab-0"
  | "tab-1"
  | "thermo-0"
  | "thermo-1"
  | "toast"
  | "toaster-0"
  | "toaster-1"
  | "track-0"
  | "track-1"
  | "trombone";

const SOURCE =
  "https://cdn.jsdelivr.net/gh/finktheartist/rubber-hose-ui@e1f52997ceb4752449deb145b35fa62d5cdd4caa/";

const assets = { art: `${SOURCE}art/`, font: `${SOURCE}fonts/patrick-hand.woff2` };
const images = new Map<ArtName, HTMLImageElement>();

/**
 * Where the painted layers (`<art><name>.webp`) and the lettering face are fetched from. Defaults
 * to the upstream repo pinned to one commit on jsDelivr; point it at your own copy to self-host.
 */
export const setHoseAssets = (next: { art?: string; font?: string }) => {
  assets.art = next.art ?? assets.art;
  assets.font = next.font ?? assets.font;
  images.clear();
};

export const art = (name: ArtName) => {
  let img = images.get(name);

  if (!img) {
    img = new Image();
    img.decoding = "async";
    img.src = `${assets.art}${name}.webp`;
    images.set(name, img);
  }

  return img;
};

const ready = (img: HTMLImageElement) => img.complete && img.naturalWidth > 0;

let face = 0;
let faceAsked = false;

export const faceVersion = () => face;

export const loadFace = () => {
  if (faceAsked || !("FontFace" in globalThis) || !("document" in globalThis)) {
    return;
  }

  faceAsked = true;

  for (const name of ["palm", "glove", "fist", "knuckle", "shoe"] as const) {
    art(name);
  }

  const font = new FontFace("Hose Hand", `url(${assets.font}) format("woff2")`);

  document.fonts.add(font);

  font
    .load()
    .then(() => {
      face += 1;

      return face;
    })
    .catch(() => face);
};

interface PlaceOptions {
  rot?: number;
  sx?: number;
  sy?: number;
  ax?: number;
  ay?: number;
  flip?: boolean;
}

export const place = (
  g: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  { rot = 0, sx = 1, sy = 1, ax = 0.5, ay = 0.5, flip = false }: PlaceOptions = {},
) => {
  if (!ready(img)) {
    return;
  }

  const h = (w * img.naturalHeight) / img.naturalWidth;

  g.save();
  g.translate(x, y);
  g.rotate(rot);
  g.scale(flip ? -sx : sx, sy);
  g.drawImage(img, -w * ax, -h * ay, w, h);
  g.restore();
};

const bend = (x0: number, y0: number, x1: number, y1: number, sag: number) => {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const l = Math.hypot(dx, dy) || 1;

  return { cx: (x0 + x1) / 2 - (dy / l) * sag, cy: (y0 + y1) / 2 + (dx / l) * sag, l };
};

export const hose = (
  g: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  sag = 0,
  w = 7,
  to?: number,
) => {
  const { cx, cy, l } = bend(x0, y0, x1, y1, sag);
  const a = to ?? Math.atan2(y1 - cy, x1 - cx);
  const k = Math.max(12, l) * 0.36;

  g.strokeStyle = INK;
  g.lineWidth = w;
  g.beginPath();
  g.moveTo(x0, y0);

  g.bezierCurveTo(
    x0 + (cx - x0) * 0.67,
    y0 + (cy - y0) * 0.67,
    x1 - Math.cos(a) * k,
    y1 - Math.sin(a) * k,
    x1,
    y1,
  );

  g.stroke();

  return a;
};

export type Glove = "palm" | "glove" | "fist" | "knuckle";

const GLOVES = {
  fist: [0.47, 0.9, true],
  glove: [0.42, 0.9, false],
  knuckle: [0.42, 0.9, false],
  palm: [0.42, 0.9, true],
} as const;

export const hand = (
  g: CanvasRenderingContext2D,
  kind: Glove,
  x: number,
  y: number,
  ang: number,
  w = 30,
  inward = 1,
) => {
  const [ax, ay, inside] = GLOVES[kind];

  place(g, art(kind), x, y, w, { ax, ay, flip: inward > 0 !== inside, rot: ang + Math.PI / 2 });
};

interface ReachOptions {
  w?: number;
  turn?: number;
  to?: number;
  lw?: number;
  inward?: number;
}

export const reach = (
  g: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  sag = 0,
  { w = 30, turn = 0, to, lw }: ReachOptions = {},
) => {
  const { cx, cy } = bend(x0, y0, x1, y1, sag);

  return hose(
    g,
    x0,
    y0,
    x1,
    y1,
    sag,
    lw ?? clamp(w * 0.25, 4.2, 11),
    to ?? Math.atan2(y1 - cy, x1 - cx) + turn,
  );
};

export const arm = (
  g: CanvasRenderingContext2D,
  kind: Glove,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  sag = 0,
  options: ReachOptions = {},
) => {
  hand(
    g,
    kind,
    x1,
    y1,
    reach(g, x0, y0, x1, y1, sag, options),
    options.w ?? 30,
    options.inward ?? (Math.sign(x0 - x1) || 1),
  );
};

const HOLE = { ax: 0.269, ay: 0.122, rx: 0.132, ry: 0.034 };

export const leg = (
  g: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  sag = 0,
  { w = 36, dir = 1, rot = 0, lw }: { w?: number; dir?: number; rot?: number; lw?: number } = {},
) => {
  const hy = y1 - 3;
  const r = rot * dir;

  place(g, art("shoe"), x1, hy, w, { ax: HOLE.ax, ay: HOLE.ay, flip: dir < 0, rot: r });
  const mouth = new Path2D();

  mouth.rect(-400, -400, 800, 400);
  mouth.ellipse(0, 0, w * HOLE.rx, w * HOLE.ry, 0, 0, TAU);
  const cut = new Path2D();

  cut.addPath(mouth, new DOMMatrix().translateSelf(x1, hy).rotateSelf((r * 180) / Math.PI));
  g.save();
  g.clip(cut);

  hose(
    g,
    x0,
    y0,
    x1,
    hy + 1,
    sag,
    Math.min(lw ?? clamp(w * 0.2, 4.2, 9), w * HOLE.rx * 2 - 1.6),
    Math.PI / 2 + (x1 - x0) * 0.004,
  );

  g.restore();
};

export const ticks = (
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  n: number,
  r0: number,
  r1: number,
  a0 = 0,
  a1 = TAU,
  lw = 2.4,
  seed = 0,
) => {
  g.strokeStyle = INK;
  g.lineWidth = lw;
  g.beginPath();
  const span = a1 - a0 >= TAU - 0.01 ? n : n - 1;

  for (let i = 0; i < n; i += 1) {
    const a = lerp(a0, a1, n === 1 ? 0.5 : i / span) + (hash(i * 3.7 + seed) - 0.5) * 0.12;
    const k = 0.8 + hash(i * 9.1 + seed) * 0.4;

    g.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0);
    g.lineTo(x + Math.cos(a) * (r0 + (r1 - r0) * k), y + Math.sin(a) * (r0 + (r1 - r0) * k));
  }

  g.stroke();
};

interface BurstOptions {
  r0?: number;
  r1?: number;
  size?: number;
  a0?: number;
  a1?: number;
  seed?: number;
  spin?: number;
  drop?: number;
}

export const burst = (
  g: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  k: number,
  n: number,
  {
    r0 = 14,
    r1 = 70,
    size = 24,
    a0 = -Math.PI,
    a1 = 0,
    seed = 0,
    spin = 1,
    drop = 0,
  }: BurstOptions = {},
) => {
  if (k < 0 || k >= 1) {
    return;
  }

  for (let j = 0; j < n; j += 1) {
    const a = lerp(a0, a1, (j + 0.5) / n) + (hash(j * 5.3 + seed) - 0.5) * 0.3;
    const r = lerp(r0, r1 * (0.75 + hash(j * 2.1 + seed) * 0.5), ease.out(k));

    place(
      g,
      img,
      x + Math.cos(a) * r,
      y + Math.sin(a) * r + drop * k * k,
      size * (k < 0.5 ? 1 : 2 - 2 * k),
      { rot: (hash(j + seed) - 0.5 + k * spin) * 1.2 },
    );
  }
};

const LAND = [1.35, 0.92, 1.06, 1] as const;
const LEAVE = [0.7, 0.35] as const;

const sfxScale = (fr: number, n: number) => {
  if (fr > n) {
    return LEAVE[fr - n - 1] ?? 0;
  }

  return LAND[Math.min(3, fr)] ?? 1;
};

export const sfx = (
  g: CanvasRenderingContext2D,
  img: HTMLImageElement,
  cx: number,
  cy: number,
  w: number,
  fr: number,
  hold: number,
  still: boolean,
  rot = 0,
) => {
  const n = Math.round(hold * 12);

  if (fr < 0 || fr > n + 2 || !ready(img)) {
    return;
  }

  const s = still ? 1 : sfxScale(fr, n);
  const jx = still ? 0 : (hash(fr * 3.1) - 0.5) * 2.4;
  const jy = still ? 0 : (hash(fr * 5.3) - 0.5) * 2.4;

  place(g, img, cx + jx, cy + jy, w * s, { rot });
};

export const write = (
  g: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  size: number,
  {
    align = "center",
    rot = 0,
    col = INK,
  }: { align?: CanvasTextAlign; rot?: number; col?: string } = {},
) => {
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  g.font = `${size}px ${FACE}`;
  g.textAlign = align;
  g.textBaseline = "middle";
  g.fillStyle = col;
  g.fillText(text, 0, 0);
  g.restore();
};

let ruler: CanvasRenderingContext2D | null = null;

export const widthOf = (text: string, size: number) => {
  ruler ??= document.createElement("canvas").getContext("2d");

  if (!ruler) {
    return text.length * size * 0.5;
  }

  ruler.font = `${size}px ${FACE}`;

  return ruler.measureText(text).width;
};

export const fitSize = (lines: string[], w: number, max: number, min = 9) => {
  let s = max;

  while (s > min && lines.some((l) => widthOf(l, s) > w)) {
    s -= 0.5;
  }

  return s;
};

export const setType = (text: string, w: number, big: number, max = 2, small = 9) => {
  const words = text.trim().split(/\s+/u);

  for (let s = big; ; s -= 0.5) {
    const lines: string[] = [];
    let cur = "";

    for (const word of words) {
      const next = cur ? `${cur} ${word}` : word;

      if (cur && widthOf(next, s) > w) {
        lines.push(cur);
        cur = word;
      } else {
        cur = next;
      }
    }

    lines.push(cur);

    if (s <= small || (lines.length <= max && lines.every((l) => widthOf(l, s) <= w))) {
      return { lines: lines.slice(0, max), size: s };
    }
  }
};
