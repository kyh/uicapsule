export interface Point {
  x: number;
  y: number;
}

const LEHMER = 2_147_483_647;

export const createRandom = (seed: number) => {
  let state = (Math.abs(Math.trunc(seed * 7919)) % (LEHMER - 1)) + 1;

  const draw = () => {
    state = (state * 48_271) % LEHMER;

    return state / LEHMER;
  };

  draw();
  draw();

  return draw;
};

const hash = (x: number, y: number, seed: number) => {
  const wave = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43_758.5453;

  return (wave - Math.floor(wave)) * 2 - 1;
};

const lerp = (from: number, to: number, t: number) => from + (to - from) * t;

const noise = (x: number, y: number, seed: number) => {
  const column = Math.floor(x);
  const row = Math.floor(y);
  const u = (x - column) ** 2 * (3 - 2 * (x - column));
  const v = (y - row) ** 2 * (3 - 2 * (y - row));

  return lerp(
    lerp(hash(column, row, seed), hash(column + 1, row, seed), u),
    lerp(hash(column, row + 1, seed), hash(column + 1, row + 1, seed), u),
    v,
  );
};

const CURVE_STEPS = 10;
const EDGE_STEP = 6;

const cubic = (from: Point, c1: Point, c2: Point, to: Point) =>
  Array.from({ length: CURVE_STEPS }, (_, index) => {
    const t = (index + 1) / CURVE_STEPS;
    const k = 1 - t;

    const at = (key: "x" | "y") =>
      k ** 3 * from[key] + 3 * k * k * t * c1[key] + 3 * k * t * t * c2[key] + t ** 3 * to[key];

    return { x: at("x"), y: at("y") };
  });

const readContour = (source: string) => {
  const points: Point[] = [];

  for (const body of source.split(/[MLC]/u).slice(1)) {
    const numbers = body.trim().split(/\s+/u).map(Number);
    const [ax = 0, ay = 0, bx, by, cx, cy] = numbers;
    const from = points.at(-1);

    if (from && bx !== undefined && by !== undefined && cx !== undefined && cy !== undefined) {
      points.push(...cubic(from, { x: ax, y: ay }, { x: bx, y: by }, { x: cx, y: cy }));
    } else {
      points.push({ x: ax, y: ay });
    }
  }

  return points;
};

export const readOutline = (path: string) =>
  path
    .split("Z")
    .filter((contour) => contour.trim() !== "")
    .map(readContour);

const edges = (contour: Point[]) =>
  contour.flatMap((from, index) => {
    const to = contour[(index + 1) % contour.length];

    return to ? [{ from, length: Math.hypot(to.x - from.x, to.y - from.y), to }] : [];
  });

export const roughen = (outline: Point[][], amount: number, seed: number) =>
  outline.map((contour) =>
    edges(contour).flatMap(({ from, length, to }) => {
      const steps = Math.max(1, Math.round(length / EDGE_STEP));

      return Array.from({ length: steps }, (_, index) => {
        const x = lerp(from.x, to.x, index / steps);
        const y = lerp(from.y, to.y, index / steps);

        const push = (salt: number) =>
          noise(x / 80, y / 80, seed + salt) * 5 +
          noise(x / 19, y / 19, seed + salt + 1) * 2.4 +
          noise(x / 5, y / 5, seed + salt + 2) * 1.5;

        return { x: x + push(11) * amount, y: y + push(47) * amount };
      });
    }),
  );

export const toPath = (outline: Point[][]) =>
  outline
    .map(
      (contour) =>
        `${contour
          .map(({ x, y }, index) => `${index === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`)
          .join("")}Z`,
    )
    .join("");

export const cutPath = (path: string, amount: number, seed: number) =>
  toPath(roughen(readOutline(path), amount, seed));

const isInside = (outline: Point[][], { x, y }: Point) =>
  outline
    .flatMap(edges)
    .filter(
      ({ from, to }) =>
        from.y > y !== to.y > y && x < ((to.x - from.x) * (y - from.y)) / (to.y - from.y) + from.x,
    ).length %
    2 ===
  1;

export const cutNicks = (
  outline: Point[][],
  count: number,
  size: number,
  amount: number,
  seed: number,
) => {
  const random = createRandom(seed);

  const sides = edges(outline[0] ?? []).filter(
    ({ from, length, to }) => length > 2 && Math.abs(to.y - from.y) / length > 0.55,
  );

  const placed: Point[] = [];
  const nicks: string[] = [];

  for (let attempt = 0; attempt < count * 14 && nicks.length < count; attempt += 1) {
    const side = sides[Math.floor(random() * sides.length)];

    if (side) {
      const { from, length, to } = side;
      const along = random();
      const anchor = { x: lerp(from.x, to.x, along), y: lerp(from.y, to.y, along) };
      const tangent = { x: (to.x - from.x) / length, y: (to.y - from.y) / length };

      const turn = isInside(outline, { x: anchor.x - tangent.y * 4, y: anchor.y + tangent.x * 4 })
        ? 1
        : -1;

      const inward = { x: -tangent.y * turn, y: tangent.x * turn };
      const base = (13 + random() * 9) * size;
      const depth = (24 + random() * 17) * size;
      const skew = (random() - 0.5) * 22 * size;

      const spot = (across: number, into: number) => ({
        x: anchor.x + tangent.x * across + inward.x * into,
        y: anchor.y + tangent.y * across + inward.y * into,
      });

      const isClear = placed.every(({ x, y }) => Math.hypot(x - anchor.x, y - anchor.y) > 66);

      if (isClear && isInside(outline, spot(0, 14))) {
        placed.push(anchor);
        nicks.push(
          toPath(
            roughen(
              [[spot(-base, -4), spot(skew, depth), spot(base, -4)]],
              amount * 0.7,
              seed + attempt,
            ),
          ),
        );
      }
    }
  }

  return nicks;
};

const BANDS = 12;

export const bandExtents = (outline: Point[][], height: number) =>
  Array.from({ length: BANDS }, (_, band) => {
    const top = (height / BANDS) * band - 8;
    const bottom = top + height / BANDS + 16;

    const xs = outline.flatMap((contour) =>
      edges(contour)
        .filter(({ from, to }) => Math.max(from.y, to.y) >= top && Math.min(from.y, to.y) <= bottom)
        .flatMap(({ from, to }) => [from.x, to.x]),
    );

    return xs.length > 0 ? { left: Math.min(...xs), right: Math.max(...xs) } : undefined;
  });
