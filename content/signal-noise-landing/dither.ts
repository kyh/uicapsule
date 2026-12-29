/** Where the page rests: the soft, half-dithered wave between clean signal and static. */
export const REST = 0.4;

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5] as const;

export const TILE = 4;

export const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

export const rankAt = (x: number, y: number) =>
  BAYER[(((y % TILE) + TILE) % TILE) * TILE + (((x % TILE) + TILE) % TILE)] ?? 0;

/** How far a tuning sits from rest towards either end, 0 to 1 each. */
export const leanOf = (noise: number) => ({
  clean: clamp((REST - noise) / REST, 0, 1),
  dirty: clamp((noise - REST) / (1 - REST), 0, 1),
});

/** An ordered-dither mask with `gone` of its sixteen cells missing. */
export const ditherMask = (gone: number, cell: number) => {
  if (gone <= 0) {
    return "none";
  }

  const cells = Array.from({ length: TILE * TILE }, (_, index) => ({
    rank: rankAt(index % TILE, Math.floor(index / TILE)),
    x: (index % TILE) * cell,
    y: Math.floor(index / TILE) * cell,
  }));

  const path = cells
    .filter(({ rank }) => rank >= gone)
    .map(
      ({ x, y }) => `M${String(x)} ${String(y)}h${String(cell)}v${String(cell)}h-${String(cell)}z`,
    )
    .join("");

  const side = String(cell * TILE);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${side}" height="${side}"><path d="${path}"/></svg>`;

  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
};
