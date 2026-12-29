const DAMPING = 0.955;
const REACH = 2;

/** A small wave tank, one cell per pixel of the plate. Pushing it leaves a wake that spreads and dies. */
export const createRipples = (columns: number, rows: number) => {
  const stride = columns + 2;
  let current = new Float32Array(stride * (rows + 2));
  let previous = new Float32Array(current.length);

  const push = (x: number, y: number, force: number) => {
    const column = Math.round(x);
    const row = Math.round(y);

    for (let offsetY = -REACH; offsetY <= REACH; offsetY += 1) {
      for (let offsetX = -REACH; offsetX <= REACH; offsetX += 1) {
        const atX = column + offsetX;
        const atY = row + offsetY;
        const falloff = 1 - Math.hypot(offsetX, offsetY) / (REACH + 1);

        if (atX >= 0 && atX < columns && atY >= 0 && atY < rows && falloff > 0) {
          const index = (atY + 1) * stride + atX + 1;
          current[index] = Math.max(-2.5, (current[index] ?? 0) - force * falloff);
        }
      }
    }
  };

  const step = () => {
    for (let row = 1; row <= rows; row += 1) {
      for (let index = row * stride + 1; index <= row * stride + columns; index += 1) {
        const around =
          (current[index - 1] ?? 0) +
          (current[index + 1] ?? 0) +
          (current[index - stride] ?? 0) +
          (current[index + stride] ?? 0);

        previous[index] = (around / 2 - (previous[index] ?? 0)) * DAMPING;
      }
    }

    [current, previous] = [previous, current];
  };

  const read = (column: number, row: number) => current[(row + 1) * stride + column + 1] ?? 0;

  return { columns, push, read, rows, step };
};

export type Ripples = ReturnType<typeof createRipples>;
