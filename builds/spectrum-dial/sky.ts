export const DAY_HOURS = 24;
export const DEGREES_PER_HOUR = 360 / DAY_HOURS;

const SPECTRUM_POSITIONS = [0, 0.22, 0.45, 0.65, 0.78, 1] as const;
const REFERENCE_HOUR = 9;
const REFERENCE_ANGLE = 225;
const ORBIT_X = 0.475;
const ORBIT_Y = 0.6;
const ORBIT_POWER = 4;
const RADIUS_X = 1.8;
const RADIUS_Y = 0.9;

/** Six hex colours from the heart of the light out to open sky, held at one hour of the day. */
export interface SkyKeyframe {
  hour: number;
  colors: readonly [string, string, string, string, string, string];
}

export const DAY_SKY: readonly SkyKeyframe[] = [
  { colors: ["#9d8cff", "#6446e8", "#3f22b4", "#1f1c74", "#0d113d", "#060820"], hour: 0 },
  { colors: ["#86c4ff", "#4f6cf0", "#4430bd", "#25227e", "#10164a", "#080b28"], hour: 3 },
  { colors: ["#f0aeff", "#b768ee", "#8640cc", "#3f32a4", "#1e2a74", "#121a50"], hour: 4 },
  { colors: ["#ffd08c", "#ff9a7c", "#f27cb0", "#9282f6", "#3a49b4", "#26337f"], hour: 5 },
  { colors: ["#ffe08a", "#ffab66", "#ff7a9e", "#8b7bff", "#b3cdff", "#d8e8ff"], hour: 7 },
  { colors: ["#ffd76a", "#ffb861", "#ff7fb8", "#7f8cff", "#dbf9ff", "#ffffff"], hour: 9 },
  { colors: ["#fff8d8", "#ffe884", "#ffb0b4", "#7cbcff", "#bfeaff", "#eefaff"], hour: 12 },
  { colors: ["#ffefac", "#ffc05e", "#ff8a92", "#5f9bff", "#a9dcff", "#e2f3ff"], hour: 15 },
  { colors: ["#ffd06a", "#ff8a3f", "#ff6288", "#b072ff", "#8a86ff", "#b4c2ff"], hour: 18 },
  { colors: ["#ffa066", "#ff5a6c", "#d63aa2", "#6a35de", "#3431a6", "#1f226e"], hour: 20 },
  { colors: ["#ff7c94", "#cb42b8", "#7430dc", "#3430b0", "#171c60", "#0b0e36"], hour: 22 },
];

type Triple = [number, number, number];

export const wrapHour = (hour: number) => ((hour % DAY_HOURS) + DAY_HOURS) % DAY_HOURS;

const mix = (from: number, to: number, amount: number) => from + (to - from) * amount;

const mixTriple = (from: Triple, to: Triple, amount: number) =>
  [
    mix(from[0], to[0], amount),
    mix(from[1], to[1], amount),
    mix(from[2], to[2], amount),
  ] satisfies Triple;

const toLinear = (channel: number) =>
  channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;

const toGamma = (channel: number) => {
  const clamped = Math.min(1, Math.max(0, channel));

  return clamped <= 0.0031308 ? clamped * 12.92 : 1.055 * clamped ** (1 / 2.4) - 0.055;
};

const hexToLab = (hex: string) => {
  const channel = (index: number) =>
    toLinear(Number.parseInt(hex.slice(index, index + 2), 16) / 255);

  const r = channel(1);
  const g = channel(3);
  const b = channel(5);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459941 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);

  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ] satisfies Triple;
};

const labToRgb = ([lightness, a, b]: Triple) => {
  const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3;

  return [
    toGamma(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    toGamma(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    toGamma(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
  ] satisfies Triple;
};

const rotateHue = ([lightness, a, b]: Triple, degrees: number) => {
  const angle = (degrees * Math.PI) / 180;

  return [
    lightness,
    a * Math.cos(angle) - b * Math.sin(angle),
    a * Math.sin(angle) + b * Math.cos(angle),
  ] satisfies Triple;
};

const compileSky = (keyframes: readonly SkyKeyframe[]) =>
  keyframes
    .map(({ colors, hour }) => ({ hour: wrapHour(hour), stops: colors.map(hexToLab) }))
    .toSorted((first, second) => first.hour - second.hour);

/** Where the light sits on the card (0 to 1, y down) and how it leans, for an hour of the day. */
export const lightAt = (hour: number) => {
  const degrees = REFERENCE_ANGLE + (hour - REFERENCE_HOUR) * DEGREES_PER_HOUR;
  const angle = (degrees * Math.PI) / 180;
  const x = Math.sin(angle);
  const y = -Math.cos(angle);
  const reach = (Math.abs(x) ** ORBIT_POWER + Math.abs(y) ** ORBIT_POWER) ** (-1 / ORBIT_POWER);

  return {
    tilt: ((hour - REFERENCE_HOUR) * DEGREES_PER_HOUR * Math.PI) / 180,
    x: 0.5 + ORBIT_X * reach * x,
    y: 0.5 + ORBIT_Y * reach * y,
  };
};

export interface SkyOptions {
  hue: number;
  reach: number;
}

export const createSky = (keyframes: readonly SkyKeyframe[], { hue, reach }: SkyOptions) => {
  const compiled = compileSky(keyframes.length > 0 ? keyframes : DAY_SKY);

  const colorsAt = (hour: number) => {
    const wrapped = wrapHour(hour);
    const after = compiled.findIndex((keyframe) => keyframe.hour > wrapped);
    const next = compiled.at(Math.max(after, 0));
    const previous = compiled.at(after === -1 ? -1 : after - 1);

    if (!next || !previous) {
      return [];
    }

    const span = wrapHour(next.hour - previous.hour) || DAY_HOURS;
    const amount = wrapHour(wrapped - previous.hour) / span;

    return previous.stops.map((stop, index) =>
      labToRgb(rotateHue(mixTriple(stop, next.stops[index] ?? stop, amount), hue)),
    );
  };

  const colorAt = (hour: number, x: number, y: number, aspect: number) => {
    const colors = colorsAt(hour);
    const light = lightAt(hour);
    const dx = x - light.x;
    const dy = (y - light.y) / aspect;
    const along = dx * Math.cos(light.tilt) + dy * Math.sin(light.tilt);
    const across = dy * Math.cos(light.tilt) - dx * Math.sin(light.tilt);
    const distance = Math.hypot(along / (RADIUS_X * reach), across / (RADIUS_Y * reach));
    const after = SPECTRUM_POSITIONS.findIndex((position) => position > distance);
    const last = colors.at(-1);

    if (after < 1 || !last) {
      return last ?? ([1, 1, 1] satisfies Triple);
    }

    const start = SPECTRUM_POSITIONS[after - 1] ?? 0;
    const end = SPECTRUM_POSITIONS[after] ?? 1;

    return mixTriple(
      colors[after - 1] ?? last,
      colors[after] ?? last,
      (distance - start) / (end - start),
    );
  };

  const toCss = (hour: number) => {
    const light = lightAt(hour);

    const stops = colorsAt(hour).map((color, index) => {
      const channels = color.map((channel) => Math.round(channel * 255)).join(" ");

      return `rgb(${channels}) ${(SPECTRUM_POSITIONS[index] ?? 1) * 100}%`;
    });

    const size = `${RADIUS_X * reach * 100}cqw ${RADIUS_Y * reach * 100}cqw`;

    return `radial-gradient(${size} at ${light.x * 100}% ${light.y * 100}%, ${stops.join(", ")})`;
  };

  return { colorAt, colorsAt, reach, toCss };
};

export type Sky = ReturnType<typeof createSky>;

const luminance = ([r, g, b]: Triple) =>
  0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);

/** Picks light or dark ink, whichever reads better over the given colours. */
export const inkFor = (colors: Triple[]) => {
  const values = colors.map(luminance);
  const darkest = Math.min(...values);
  const lightest = Math.max(...values);
  const onDark = 1.05 / (lightest + 0.05);
  const onLight = (darkest + 0.05) / 0.0555;

  return onLight >= onDark ? "dark" : "light";
};
