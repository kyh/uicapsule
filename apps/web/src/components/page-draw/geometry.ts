export interface Box {
  h: number;
  w: number;
  x: number;
  y: number;
}

export interface Point {
  x: number;
  y: number;
}

/** A stroke as evenly spaced dots, in drawing order. */
export type Points = Point[];

export const DOT_GAP = 4.8;

const ICON_GAP = 1.2;

/** The runs of a stroke whose dots pass, so a cut never joins across its gap. */
export const keepPoints = (points: Points, keep: (point: Point) => boolean) => {
  const runs: Points[] = [];
  let run: Points = [];

  for (const point of points) {
    if (keep(point)) {
      run.push(point);
    } else if (run.length > 0) {
      runs.push(run);
      run = [];
    }
  }

  return run.length > 0 ? [...runs, run] : runs;
};

const steps = (length: number, gap = DOT_GAP) =>
  Array.from({ length: Math.floor(length / gap) + 1 }, (_, index) => index * gap);

export const linePoints = (x1: number, y1: number, x2: number, y2: number) => {
  const length = Math.hypot(x2 - x1, y2 - y1);

  return steps(length).map((at) => {
    const share = length === 0 ? 0 : at / length;

    return { x: x1 + (x2 - x1) * share, y: y1 + (y2 - y1) * share };
  });
};

const rightHalfFromTopCenter = (
  distance: number,
  width: number,
  height: number,
  radius: number,
) => {
  const top = width / 2 - radius;
  const corner = (Math.PI / 2) * radius;
  const side = height - 2 * radius;

  if (distance <= top) {
    return { x: distance, y: 0 };
  }

  if (distance <= top + corner) {
    const angle = (distance - top) / radius;

    return { x: top + Math.sin(angle) * radius, y: radius - Math.cos(angle) * radius };
  }

  if (distance <= top + corner + side) {
    return { x: width / 2, y: radius + distance - top - corner };
  }

  if (distance <= top + 2 * corner + side) {
    const angle = (distance - top - corner - side) / radius;

    return {
      x: top + Math.cos(angle) * radius,
      y: height - radius + Math.sin(angle) * radius,
    };
  }

  return { x: width / 2 - radius - (distance - top - 2 * corner - side), y: height };
};

/** A rounded outline traced from the top centre, both ways round. */
export const rectPoints = ({ x, y, w, h }: Box, cornerRadius: number) => {
  const radius = Math.min(cornerRadius, w / 2, h / 2);
  const length = w + h - 4 * radius + Math.PI * radius;
  const half = steps(length).map((at) => rightHalfFromTopCenter(at, w, h, radius));
  const center = x + w / 2;

  return [
    half.map((point) => ({ x: center + point.x, y: y + point.y })),
    half.map((point) => ({ x: center - point.x, y: y + point.y })),
  ];
};

/** An SVG shape's outline in viewport coordinates. */
export const samplePoints = (outline: SVGGeometryElement, matrix: DOMMatrix) => {
  const scale = Math.sqrt(Math.abs(matrix.a * matrix.d - matrix.b * matrix.c)) || 1;

  const length = outline.getTotalLength();

  if (length === 0) {
    return [];
  }

  return steps(length, ICON_GAP / scale).map((at) => {
    const { x, y } = outline.getPointAtLength(at).matrixTransform(matrix);

    return { x, y };
  });
};
