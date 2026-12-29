export interface Point {
  x: number;
  y: number;
}

/** Where the image sits: its centre relative to the viewport's, and the log of its zoom. */
export interface Placement extends Point {
  log: number;
}

export interface Geometry {
  /** Share of the viewport the image fills when fitted. */
  fitRatio: number;
  imageHeight: number;
  imageWidth: number;
  maxZoom: number;
  minZoom: number;
  viewHeight: number;
  viewWidth: number;
}

const STIFFNESS = 0.55;

export const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

/** iOS-style resistance: follows the finger at first, then gives less and less. */
export const rubber = (value: number, limit: number, reach: number) => {
  const inside = clamp(value, -limit, limit);
  const over = Math.abs(value - inside);

  return inside + Math.sign(value - inside) * reach * (1 - 1 / ((over * STIFFNESS) / reach + 1));
};

/** The finger travel that would have produced a rubber-banded position. */
export const unrubber = (value: number, limit: number, reach: number) => {
  const inside = clamp(value, -limit, limit);
  const over = Math.min(Math.abs(value - inside), reach * 0.98);

  return inside + Math.sign(value - inside) * (reach / STIFFNESS) * (1 / (1 - over / reach) - 1);
};

/** The zoom that shows the whole image. */
export const fitLog = (geometry: Geometry) => {
  const { fitRatio, imageHeight, imageWidth, maxZoom, viewHeight, viewWidth } = geometry;
  const fit = Math.min(viewWidth / imageWidth, viewHeight / imageHeight) * fitRatio;

  return Math.log(clamp(fit, 0.01, maxZoom));
};

export const zoomRange = (geometry: Geometry) => ({
  max: Math.log(geometry.maxZoom),
  min: Math.min(Math.log(geometry.minZoom), fitLog(geometry)),
});

const axisLimit = (image: number, view: number, fitted: number) =>
  Math.max((image - view) / 2 + Math.max(24, (view - fitted) / 2), (view - image) / 2);

/** How far the centre may drift each way before the image is out of reach. */
export const panLimit = (geometry: Geometry, log: number) => {
  const { imageHeight, imageWidth, viewHeight, viewWidth } = geometry;
  const scale = Math.exp(log);
  const fit = Math.exp(fitLog(geometry));

  return {
    x: axisLimit(imageWidth * scale, viewWidth, imageWidth * fit),
    y: axisLimit(imageHeight * scale, viewHeight, imageHeight * fit),
  };
};

export const settlePlacement = (geometry: Geometry, { log, x, y }: Placement) => {
  const range = zoomRange(geometry);
  const settledLog = clamp(log, range.min, range.max);
  const limit = panLimit(geometry, settledLog);

  return {
    log: settledLog,
    x: clamp(x, -limit.x, limit.x),
    y: clamp(y, -limit.y, limit.y),
  };
};

/** Zooms about a point, keeping whatever is under it in place. */
export const zoomAbout = ({ log, x, y }: Placement, target: number, anchor: Point) => {
  const ratio = Math.exp(target - log);

  return {
    log: target,
    x: anchor.x - (anchor.x - x) * ratio,
    y: anchor.y - (anchor.y - y) * ratio,
  };
};

export const formatZoom = (log: number) => `${String(Math.round(Math.exp(log) * 100))}%`;
