export const SPRITE_LEVELS = 24;

export interface RingStyle {
  cell: number;
  color: string;
  glow: number;
  size: number;
  weight: number;
}

const DOT_RADIUS = 1 / 14;

export const createRingSprites = (style: RingStyle) => {
  const { cell, color, glow, size, weight } = style;
  const extent = Math.max(2, Math.ceil(cell * 1.8));
  const canvas = document.createElement("canvas");
  canvas.width = extent * (SPRITE_LEVELS + 1);
  canvas.height = extent;
  const context = canvas.getContext("2d");

  if (context !== null) {
    context.fillStyle = color;
    context.strokeStyle = color;

    for (let level = 0; level <= SPRITE_LEVELS; level += 1) {
      const lit = level / SPRITE_LEVELS;
      const x = extent * (level + 0.5);
      const y = extent / 2;

      context.globalAlpha = 0.075;
      context.beginPath();
      context.arc(x, y, cell * DOT_RADIUS, 0, Math.PI * 2);
      context.fill();

      if (level > 0) {
        const radius = (cell * size * (0.86 + 0.14 * lit)) / 2;
        const line = Math.min(cell * weight, radius);

        if (glow > 0) {
          const reach = radius + (extent / 2 - radius) * 0.95;
          const halo = context.createRadialGradient(x, y, radius * 0.5, x, y, reach);
          halo.addColorStop(0, color);
          halo.addColorStop(1, "transparent");
          context.globalAlpha = glow * 0.5 * lit * lit;
          context.fillStyle = halo;
          context.fillRect(x - extent / 2, 0, extent, extent);
          context.fillStyle = color;
        }

        context.globalAlpha = lit;
        context.lineWidth = line;
        context.beginPath();
        context.arc(x, y, radius - line / 2, 0, Math.PI * 2);
        context.stroke();
        context.globalAlpha = lit * 0.4;
        context.beginPath();
        context.arc(x, y, cell * 0.036, 0, Math.PI * 2);
        context.fill();
      }
    }
  }

  return { canvas, extent };
};

export type RingSprites = ReturnType<typeof createRingSprites>;
