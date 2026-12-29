export const AIR_COLUMNS = 56;
export const AIR_ROWS = 36;

const CELLS = AIR_COLUMNS * AIR_ROWS;
const MAX_PUSH = 0.55;
const MAX_HEAT = 1.6;

const read = (values: Float32Array, index: number) => values[index] ?? 0;

export interface Gust {
  heat: number;
  pushX: number;
  pushY: number;
  radius: number;
  x: number;
  y: number;
}

/** A coarse grid of displaced air: gusts push it, it climbs, spreads and settles. */
export const createAirField = () => {
  let cells = new Float32Array(CELLS * 4);
  let next = new Float32Array(CELLS * 4);

  const sample = (x: number, y: number, channel: number) => {
    const column = Math.min(Math.max(x, 0), AIR_COLUMNS - 1.001);
    const row = Math.min(Math.max(y, 0), AIR_ROWS - 1.001);
    const left = Math.floor(column);
    const bottom = Math.floor(row);
    const fx = column - left;
    const fy = row - bottom;
    const index = (bottom * AIR_COLUMNS + left) * 4 + channel;
    const above = index + AIR_COLUMNS * 4;
    const low = read(cells, index) * (1 - fx) + read(cells, index + 4) * fx;
    const high = read(cells, above) * (1 - fx) + read(cells, above + 4) * fx;

    return low * (1 - fy) + high * fy;
  };

  const push = (gust: Gust, aspect: number) => {
    for (let row = 0; row < AIR_ROWS; row += 1) {
      for (let column = 0; column < AIR_COLUMNS; column += 1) {
        const dx = (((column + 0.5) / AIR_COLUMNS) * 2 - 1) * aspect - gust.x;
        const dy = ((row + 0.5) / AIR_ROWS) * 2 - 1 - gust.y;
        const weight = Math.exp(-(dx * dx + dy * dy) / (gust.radius * gust.radius));

        if (weight > 0.004) {
          const index = (row * AIR_COLUMNS + column) * 4;
          const x = read(cells, index) + gust.pushX * weight;
          const y = read(cells, index + 1) + gust.pushY * weight;
          const heat = read(cells, index + 2) + gust.heat * weight;
          cells[index] = Math.min(Math.max(x, -MAX_PUSH), MAX_PUSH);
          cells[index + 1] = Math.min(Math.max(y, -MAX_PUSH), MAX_PUSH);
          cells[index + 2] = Math.min(Math.max(heat, -MAX_HEAT), MAX_HEAT);
        }
      }
    }
  };

  const step = (seconds: number, aspect: number) => {
    const calm = Math.exp(-1.9 * seconds);
    const cool = Math.exp(-1.5 * seconds);
    const climb = 0.3 * seconds * AIR_ROWS;

    for (let row = 0; row < AIR_ROWS; row += 1) {
      for (let column = 0; column < AIR_COLUMNS; column += 1) {
        const index = (row * AIR_COLUMNS + column) * 4;
        const fromX = column - ((read(cells, index) * 1.4 * seconds) / (2 * aspect)) * AIR_COLUMNS;
        const fromY = row - climb - read(cells, index + 1) * 0.7 * seconds * AIR_ROWS;
        next[index] = sample(fromX, fromY, 0) * calm;
        next[index + 1] = sample(fromX, fromY, 1) * calm;
        next[index + 2] = sample(fromX, fromY, 2) * cool;
      }
    }

    [cells, next] = [next, cells];
  };

  return {
    heat: () => {
      let total = 0;

      for (let index = 2; index < cells.length; index += 4) {
        total += read(cells, index);
      }

      return total / CELLS;
    },
    push,
    read: () => cells,
    sampleAt: (x: number, y: number, aspect: number) => {
      const column = ((x / aspect + 1) / 2) * AIR_COLUMNS - 0.5;
      const row = ((y + 1) / 2) * AIR_ROWS - 0.5;

      return { x: sample(column, row, 0), y: sample(column, row, 1) };
    },
    step,
  };
};
