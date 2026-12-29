const SHADES = {
  accent: [30, 60],
  border: [27, 29],
  dim: [20, 36],
  header: [26, 19],
  hot: [90, 97],
  muted: [22, 60],
  surface: [27, 14],
  text: [28, 68],
  title: [50, 96],
} as const satisfies Record<string, readonly [saturation: number, lightness: number]>;

export type Shade = keyof typeof SHADES;

export const shade = (hue: number, name: Shade, alpha = 1) => {
  const [saturation, lightness] = SHADES[name];

  return `hsla(${hue}, ${saturation}%, ${lightness}%, ${alpha})`;
};
