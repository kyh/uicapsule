interface Palette {
  hills: readonly [string, string, string];
  name: string;
  skyBottom: string;
  skyTop: string;
  sun: string;
  sunY: number;
}

const PALETTES = [
  {
    hills: ["#e9a46b", "#b5654a", "#5b2c3a"],
    name: "Dunes",
    skyBottom: "#ffd9a0",
    skyTop: "#ff8f6b",
    sun: "#fff3d6",
    sunY: 52,
  },
  {
    hills: ["#7fb8a4", "#3f7f74", "#1d3b40"],
    name: "Fjord",
    skyBottom: "#d9f0ea",
    skyTop: "#8cc7d9",
    sun: "#ffffff",
    sunY: 30,
  },
  {
    hills: ["#b48fd6", "#6d4fa1", "#2c2152"],
    name: "Dusk",
    skyBottom: "#ffb3a7",
    skyTop: "#6b5bb8",
    sun: "#ffe1b8",
    sunY: 64,
  },
  {
    hills: ["#9cc56b", "#4f8a3c", "#20452a"],
    name: "Meadow",
    skyBottom: "#f4f7d9",
    skyTop: "#9fd2ee",
    sun: "#fffbe0",
    sunY: 26,
  },
  {
    hills: ["#3d5a80", "#293f5e", "#141f33"],
    name: "Night",
    skyBottom: "#30476b",
    skyTop: "#0d1526",
    sun: "#f2f0dc",
    sunY: 34,
  },
  {
    hills: ["#f2c14e", "#d2793a", "#7a3324"],
    name: "Canyon",
    skyBottom: "#ffe6b3",
    skyTop: "#f6a15b",
    sun: "#fff8e6",
    sunY: 40,
  },
  {
    hills: ["#e6eef2", "#a9bccb", "#5d7389"],
    name: "Snow",
    skyBottom: "#f6f8fb",
    skyTop: "#bcd0e0",
    sun: "#ffffff",
    sunY: 36,
  },
  {
    hills: ["#ef8fa3", "#b04f74", "#4a1f3d"],
    name: "Bloom",
    skyBottom: "#ffe2d6",
    skyTop: "#f7a8b8",
    sun: "#fff4ec",
    sunY: 58,
  },
] as const satisfies readonly Palette[];

const ridge = (seed: number, base: number, amplitude: number) => {
  const points = Array.from({ length: 19 }, (_, step) => {
    const x = step * 10;

    const y =
      base -
      amplitude *
        (Math.sin(x * 0.031 + seed * 1.7) * 0.6 +
          Math.sin(x * 0.083 + seed * 2.9) * 0.3 +
          Math.sin(x * 0.19 + seed) * 0.1);

    return `${x},${y.toFixed(1)}`;
  });

  return `M0,120 L${points.join(" L")} L180,120 Z`;
};

const paletteAt = (index: number) => PALETTES[index % PALETTES.length] ?? PALETTES[0];

export const photoName = (index: number) => paletteAt(index).name;

export const FilmPhoto = ({ index }: { index: number }) => {
  const palette = paletteAt(index);
  const seed = index * 1.37 + 0.5;
  const id = `film-photo-${index}`;
  const sunX = 40 + ((index * 47) % 100);

  return (
    <svg viewBox="0 0 180 120" className="block size-full" preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id={`${id}-sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={palette.skyTop} />
          <stop offset="1" stopColor={palette.skyBottom} />
        </linearGradient>
        <radialGradient id={`${id}-glow`}>
          <stop offset="0" stopColor={palette.sun} stopOpacity="0.85" />
          <stop offset="1" stopColor={palette.sun} stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="180" height="120" fill={`url(#${id}-sky)`} />
      <circle cx={sunX} cy={palette.sunY} r="34" fill={`url(#${id}-glow)`} />
      <circle cx={sunX} cy={palette.sunY} r="11" fill={palette.sun} />
      <path d={ridge(seed, 74, 16)} fill={palette.hills[0]} />
      <path d={ridge(seed + 2.1, 92, 12)} fill={palette.hills[1]} />
      <path d={ridge(seed + 4.3, 108, 8)} fill={palette.hills[2]} />
    </svg>
  );
};
