export interface LoaderFrame {
  t: number;
  progress: number;
  level: number;
}

export interface LoaderPaint {
  ctx: CanvasRenderingContext2D;
  size: number;
  t: number;
  compact: boolean;
}

export type Sampler = (frame: LoaderFrame, out: Float32Array) => void;

export interface LoaderRenderer {
  stride: number;
  length: number;
  angular: readonly number[];
  sample: (animation: string, frame: LoaderFrame, out: Float32Array) => void;
  draw: (paint: LoaderPaint, attrs: Float32Array) => void;
}

export interface RendererOptions {
  dot: "square" | "circle";
  gridSize: number;
}

export const pickSampler = <K extends string>(
  samplers: Record<K, Sampler>,
  fallback: K,
  animation: string,
) => {
  const entry = Object.entries<Sampler>(samplers).find(([key]) => key === animation);

  return entry === undefined ? samplers[fallback] : entry[1];
};

export const fillDot = (
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  square: boolean,
) => {
  if (radius <= 0.05) {
    return;
  }

  if (square) {
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);

    return;
  }

  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
};
