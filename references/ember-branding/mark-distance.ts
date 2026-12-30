export const MARK_TEXTURE = 160;

const MARK_UNITS = 100;
const PADDING = 0.8;
const FAR = 1e20;

const at = (values: Float64Array, index: number) => values[index] ?? 0;

interface Scratch {
  bounds: Float64Array;
  line: Float64Array;
  sites: Int32Array;
}

const sweep = (
  grid: Float64Array,
  { bounds, line, sites }: Scratch,
  offset: number,
  stride: number,
) => {
  let last = 0;
  sites[0] = 0;
  bounds[0] = -FAR;
  bounds[1] = FAR;

  for (let i = 0; i < MARK_TEXTURE; i += 1) {
    line[i] = at(grid, offset + i * stride);
  }

  const crossing = (from: number, site: number) =>
    (at(line, from) - at(line, site) + from * from - site * site) / (from - site) / 2;

  for (let i = 1; i < MARK_TEXTURE; i += 1) {
    let meets = crossing(i, sites[last] ?? 0);

    while (last > 0 && meets <= at(bounds, last)) {
      last -= 1;
      meets = crossing(i, sites[last] ?? 0);
    }

    last += 1;
    sites[last] = i;
    bounds[last] = meets;
    bounds[last + 1] = FAR;
  }

  let nearest = 0;

  for (let i = 0; i < MARK_TEXTURE; i += 1) {
    while (at(bounds, nearest + 1) < i) {
      nearest += 1;
    }

    const site = sites[nearest] ?? 0;
    grid[offset + i * stride] = at(line, site) + (i - site) ** 2;
  }
};

const squaredDistances = (grid: Float64Array) => {
  const scratch: Scratch = {
    bounds: new Float64Array(MARK_TEXTURE + 1),
    line: new Float64Array(MARK_TEXTURE),
    sites: new Int32Array(MARK_TEXTURE + 1),
  };

  for (let x = 0; x < MARK_TEXTURE; x += 1) {
    sweep(grid, scratch, x, MARK_TEXTURE);
  }

  for (let y = 0; y < MARK_TEXTURE; y += 1) {
    sweep(grid, scratch, y * MARK_TEXTURE, 1);
  }

  return grid;
};

export const markDistances = (path: string) => {
  const canvas = document.createElement("canvas");
  canvas.width = MARK_TEXTURE;
  canvas.height = MARK_TEXTURE;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  const size = MARK_TEXTURE * MARK_TEXTURE;
  const distances = Float32Array.from({ length: size }, () => 1);

  if (!context) {
    return distances;
  }

  const drawn = MARK_TEXTURE * PADDING;
  const outline = new Path2D(path);
  const margin = (MARK_TEXTURE - drawn) / 2;
  context.translate(margin, margin);
  context.scale(drawn / MARK_UNITS, drawn / MARK_UNITS);
  context.clip(outline, "evenodd");
  context.fillRect(0, 0, MARK_UNITS, MARK_UNITS);

  const { data } = context.getImageData(0, 0, MARK_TEXTURE, MARK_TEXTURE);
  const outside = new Float64Array(size);
  const inside = new Float64Array(size);

  for (let i = 0; i < size; i += 1) {
    const cover = (data[i * 4 + 3] ?? 0) / 255;
    outside[i] = cover === 0 ? FAR : Math.max(0, 0.5 - cover) ** 2;
    inside[i] = cover === 1 ? FAR : Math.max(0, cover - 0.5) ** 2;
  }

  squaredDistances(outside);
  squaredDistances(inside);

  for (let i = 0; i < size; i += 1) {
    distances[i] = ((Math.sqrt(at(outside, i)) - Math.sqrt(at(inside, i))) / MARK_TEXTURE) * 2;
  }

  return distances;
};
