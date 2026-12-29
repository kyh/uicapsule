const STIFFNESS = 0.42;
const DAMPING = 0.955;
const STEP_SECONDS = 1 / 60;
const MAX_STEPS = 4;
const POKE_RADIUS = 3.2;

/** One height per halftone dot. Pokes spread outward as ripples and die down. */
export const createRippleGrid = () => {
  let columns = 0;
  let rows = 0;
  let heights = new Float32Array(0);
  let speeds = new Float32Array(0);
  let texels = new Uint8Array(0);
  let carry = 0;

  const heightAt = (column: number, row: number) =>
    heights[
      Math.min(rows - 1, Math.max(0, row)) * columns + Math.min(columns - 1, Math.max(0, column))
    ] ?? 0;

  const tick = () => {
    for (let row = 0; row < rows; row += 1) {
      for (let column = 0; column < columns; column += 1) {
        const index = row * columns + column;

        const around =
          (heightAt(column - 1, row) +
            heightAt(column + 1, row) +
            heightAt(column, row - 1) +
            heightAt(column, row + 1)) /
          4;

        const pull = (around - (heights[index] ?? 0)) * STIFFNESS;
        speeds[index] = ((speeds[index] ?? 0) + pull) * DAMPING;
      }
    }

    for (let index = 0; index < heights.length; index += 1) {
      heights[index] = ((heights[index] ?? 0) + (speeds[index] ?? 0)) * 0.992;
    }
  };

  return {
    poke: (u: number, v: number, force: number) => {
      const centerColumn = u * columns;
      const centerRow = (1 - v) * rows;
      const reach = Math.ceil(POKE_RADIUS * 2);
      const firstRow = Math.max(0, Math.floor(centerRow) - reach);
      const lastRow = Math.min(rows - 1, Math.floor(centerRow) + reach);
      const firstColumn = Math.max(0, Math.floor(centerColumn) - reach);
      const lastColumn = Math.min(columns - 1, Math.floor(centerColumn) + reach);

      for (let row = firstRow; row <= lastRow; row += 1) {
        for (let column = firstColumn; column <= lastColumn; column += 1) {
          const distance = Math.hypot(column + 0.5 - centerColumn, row + 0.5 - centerRow);
          const index = row * columns + column;
          const push = force * Math.exp(-((distance / POKE_RADIUS) ** 2));
          heights[index] = Math.min(1, Math.max(-1, (heights[index] ?? 0) + push));
        }
      }
    },
    resize: (nextColumns: number, nextRows: number) => {
      if (nextColumns === columns && nextRows === rows) {
        return;
      }

      columns = nextColumns;
      rows = nextRows;
      heights = new Float32Array(columns * rows);
      speeds = new Float32Array(columns * rows);
      texels = new Uint8Array(columns * rows);
    },
    step: (delta: number) => {
      carry = Math.min(carry + delta, STEP_SECONDS * MAX_STEPS);

      while (carry >= STEP_SECONDS) {
        carry -= STEP_SECONDS;
        tick();
      }

      for (let index = 0; index < heights.length; index += 1) {
        texels[index] = Math.round(((heights[index] ?? 0) + 1) * 127.5);
      }

      return texels;
    },
  };
};

export type RippleGrid = ReturnType<typeof createRippleGrid>;
