export const TAU = Math.PI * 2;

export const clamp = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value));

export const frac = (value: number) => value - Math.floor(value);

export const lerp = (from: number, to: number, amount: number) => from + (to - from) * amount;

export const smoothstep = (edge0: number, edge1: number, value: number) => {
  const x = clamp((value - edge0) / (edge1 - edge0));

  return x * x * (3 - 2 * x);
};

export const easeInOut = (value: number) => {
  const x = clamp(value);

  return x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2;
};

export const easeOut = (value: number) => 1 - (1 - clamp(value)) ** 3;

const springRaw = (x: number, damping: number) => {
  const omega = 4.6 / damping;
  const damped = omega * Math.sqrt(1 - damping * damping);
  const envelope = Math.exp(-damping * omega * x);

  return (
    1 - envelope * (Math.cos(damped * x) + ((damping * omega) / damped) * Math.sin(damped * x))
  );
};

export const spring = (value: number, damping = 0.5) => {
  const x = clamp(value);

  return springRaw(x, damping) + (1 - springRaw(1, damping)) * x * x * x;
};

export const bump = (distance: number, width: number) => Math.exp(-((distance / width) ** 2));

export const wrapDistance = (value: number) => {
  const x = frac(value + 0.5) - 0.5;

  return x;
};

export const trail = (behind: number, length: number) => {
  const d = frac(behind);

  return d < length ? (1 - d / length) ** 2 : 0;
};

export const pulse = (value: number) => 0.5 - 0.5 * Math.cos(TAU * value);

export const lerpAngle = (from: number, to: number, amount: number) => {
  const delta = Math.atan2(Math.sin(to - from), Math.cos(to - from));

  return from + delta * amount;
};

export const hash = (a: number, b = 0, c = 0) =>
  frac(Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43_758.5453);

const lattice = (x: number, y: number, z: number) => hash(x, y, z) * 2 - 1;

const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);

export const noise3 = (x: number, y: number, z: number) => {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const zi = Math.floor(z);
  const u = fade(x - xi);
  const v = fade(y - yi);
  const w = fade(z - zi);
  const x00 = lerp(lattice(xi, yi, zi), lattice(xi + 1, yi, zi), u);
  const x10 = lerp(lattice(xi, yi + 1, zi), lattice(xi + 1, yi + 1, zi), u);
  const x01 = lerp(lattice(xi, yi, zi + 1), lattice(xi + 1, yi, zi + 1), u);
  const x11 = lerp(lattice(xi, yi + 1, zi + 1), lattice(xi + 1, yi + 1, zi + 1), u);

  return lerp(lerp(x00, x10, v), lerp(x01, x11, v), w);
};

const TOKEN_GAPS = [0.16, 0.34, 0.11, 0.52, 0.2, 0.14, 0.41, 0.26, 0.09, 0.3] as const;

const TOKEN_PERIOD = TOKEN_GAPS.reduce((sum, gap) => sum + gap, 0);

export const recentTokens = (t: number, window: number) => {
  const ages: number[] = [];
  const cycle = Math.floor(t / TOKEN_PERIOD);
  const start = (cycle - 1) * TOKEN_PERIOD;
  let at = start;

  for (let pass = 0; pass < 3; pass += 1) {
    for (const gap of TOKEN_GAPS) {
      at += gap;
      const age = t - at;

      if (age >= 0 && age <= window) {
        ages.push(age);
      }
    }
  }

  return ages;
};

export const simulatedProgress = (t: number, period = 3.4) => {
  const p = frac(t / period);

  return p < 0.82 ? easeOut(p / 0.82) : 1;
};

export const stepTimeline = (t: number, durations: readonly number[]) => {
  const total = durations.reduce((sum, d) => sum + d, 0);
  let local = frac(t / total) * total;
  let index = 0;

  for (const duration of durations) {
    if (local < duration) {
      return { index, progress: local / duration };
    }

    local -= duration;
    index += 1;
  }

  return { index: durations.length - 1, progress: 1 };
};

export const simulatedLevel = (t: number) => {
  const syllable = clamp(0.5 + 0.9 * noise3(t * 2.4, 3.7, 0.5));
  const phrase = smoothstep(-0.2, 0.3, Math.sin(t * 0.9) + 0.35 * Math.sin(t * 2.3));

  return syllable * phrase;
};
