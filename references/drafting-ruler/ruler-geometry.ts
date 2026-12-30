export type RulerEdge = "cm" | "in";

export type RulerSnap = "fine" | "coarse" | "off";

/** A position on the sheet, in centimetres from its centre. */
export interface SheetPoint {
  x: number;
  y: number;
}

/** A stretch worth measuring: the ruler docks to it, and the demo pencils it in. */
export interface RulerGuide {
  edge: RulerEdge;
  from: SheetPoint;
  to: SheetPoint;
}

export interface RulerPose extends SheetPoint {
  angle: number;
}

export interface RulerBody {
  centimetres: number;
  inches: number;
  length: number;
  /** Where zero sits along the ruler, measured from its middle. */
  zero: number;
}

export const INCH = 2.54;
export const RULER_HEIGHT = 3.2;
export const PAD_START = 1.6;

const PAD_END = 1;
const DOCK_REACH = 0.4;
const DOCK_TWIST = 5;

const STEPS = {
  cm: { coarse: 0.5, fine: 0.1, off: 0.01 },
  in: { coarse: INCH / 4, fine: INCH / 16, off: INCH / 400 },
} as const;

export const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

export const bodyFor = (centimetres: number) => {
  const length = PAD_START + centimetres + PAD_END;

  return {
    centimetres,
    inches: Math.floor((centimetres + 0.5) / INCH),
    length,
    zero: PAD_START - length / 2,
  };
};

export const stepOf = (edge: RulerEdge, snap: RulerSnap) => STEPS[edge][snap];

export const reachOf = (edge: RulerEdge, body: RulerBody) =>
  edge === "cm" ? body.centimetres : body.inches * INCH;

export const edgeOffset = (edge: RulerEdge) =>
  edge === "cm" ? -RULER_HEIGHT / 2 : RULER_HEIGHT / 2;

export const snapAlong = (along: number, edge: RulerEdge, snap: RulerSnap, body: RulerBody) => {
  const step = stepOf(edge, snap);

  return clamp(Math.round(along / step) * step, 0, reachOf(edge, body));
};

const turn = ({ x, y }: SheetPoint, degrees: number) => {
  const radians = (degrees * Math.PI) / 180;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);

  return { x: x * cos - y * sin, y: x * sin + y * cos };
};

export const toSheet = (pose: RulerPose, local: SheetPoint) => {
  const turned = turn(local, pose.angle);

  return { x: pose.x + turned.x, y: pose.y + turned.y };
};

export const toRuler = (pose: RulerPose, point: SheetPoint) =>
  turn({ x: point.x - pose.x, y: point.y - pose.y }, -pose.angle);

export const pointAlong = (
  pose: RulerPose,
  body: RulerBody,
  edge: RulerEdge,
  centimetres: number,
) => toSheet(pose, { x: body.zero + centimetres, y: edgeOffset(edge) });

const readable = ({ from, to }: RulerGuide) => {
  const angle = (Math.atan2(to.y - from.y, to.x - from.x) * 180) / Math.PI;

  return Math.abs(angle) > 90
    ? { angle: angle - Math.sign(angle) * 180, start: to }
    : { angle, start: from };
};

export const guideLength = ({ from, to }: RulerGuide) => Math.hypot(to.x - from.x, to.y - from.y);

/** The pose that lays a guide's edge along it with zero on its first point. */
export const poseFor = (guide: RulerGuide, body: RulerBody, edge = guide.edge) => {
  const { angle, start } = readable(guide);
  const zero = turn({ x: body.zero, y: edgeOffset(edge) }, angle);

  return { angle, x: start.x - zero.x, y: start.y - zero.y };
};

const EDGES = ["cm", "in"] as const;

/** Pulls a ruler that was let go close to a guide the rest of the way onto it. */
export const dock = (pose: RulerPose, guides: readonly RulerGuide[], body: RulerBody) => {
  for (const guide of guides) {
    for (const edge of EDGES) {
      const target = poseFor(guide, body, edge);
      const zero = toRuler(target, pointAlong(pose, body, edge, 0));
      const along = zero.x - body.zero;
      const away = zero.y - edgeOffset(edge);

      if (
        Math.abs(pose.angle - target.angle) < DOCK_TWIST &&
        Math.abs(away) < DOCK_REACH &&
        along < guideLength(guide) &&
        along > -reachOf(edge, body)
      ) {
        const shift = Math.abs(along) < DOCK_REACH ? 0 : along;

        return { angle: target.angle, ...toSheet(target, { x: shift, y: 0 }) };
      }
    }
  }

  if (pose.angle % 90 !== 0) {
    return pose;
  }

  return {
    angle: pose.angle,
    x: Math.round(pose.x * 10) / 10,
    y: Math.round(pose.y * 10) / 10,
  };
};

const greatestDivisor = (a: number, b: number): number => (b === 0 ? a : greatestDivisor(b, a % b));

const inchText = (centimetres: number) => {
  const sixteenths = Math.round((centimetres / INCH) * 16);
  const whole = Math.floor(sixteenths / 16);
  const rest = sixteenths % 16;

  if (rest === 0) {
    return `${String(whole)} in`;
  }

  const divisor = greatestDivisor(rest, 16);
  const fraction = `${String(rest / divisor)}/${String(16 / divisor)}`;

  return whole === 0 ? `${fraction} in` : `${String(whole)} ${fraction} in`;
};

export const lengthText = (centimetres: number, edge: RulerEdge) =>
  edge === "cm" ? `${centimetres.toFixed(1)} cm` : inchText(centimetres);

/** How far left the sheet moves so a ruler lying on the first guide sits in the middle. */
export const asideFor = (guides: readonly RulerGuide[], body: RulerBody, half: number) => {
  const [first] = guides;

  if (!first) {
    return 0;
  }

  const leftmost = Math.min(...guides.flatMap(({ from, to }) => [from.x, to.x]));

  return clamp(poseFor(first, body).x, 0, Math.max(0, half + leftmost - 0.8));
};
