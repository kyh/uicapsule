export interface Point {
  x: number;
  y: number;
}

interface Particle extends Point {
  beforeX: number;
  beforeY: number;
  give: number;
}

export interface LanyardLayout {
  /** Where the strap is held, above the frame. */
  anchors: readonly [Point, Point];
  /** Where the pass hangs from when nothing moves. */
  rest: Point;
  /** Size of the pass below the point it hangs from. */
  width: number;
  drop: number;
  /** How far the strap gives when it is pulled. */
  reach: number;
}

export interface LanyardForces {
  /** Pixels per second squared. */
  gravity: number;
  /** How quickly a swing dies down. */
  damping: number;
  /** Strength of the draught that keeps the pass moving. */
  breeze: number;
}

export const LANYARD_STEP = 1 / 240;

const LINKS = 9;
const ITERATIONS = 10;
const TOP_SPEED = 5200 * LANYARD_STEP;

const particle = (x: number, y: number, give: number) => ({ beforeX: x, beforeY: y, give, x, y });

const distance = (from: Point, to: Point) => Math.hypot(to.x - from.x, to.y - from.y);

const link = (from: Particle, to: Particle, length: number, isRope: boolean) => {
  const x = to.x - from.x;
  const y = to.y - from.y;
  const span = Math.hypot(x, y) || 1;
  const give = from.give + to.give;

  if (give === 0 || (isRope && span < length)) {
    return;
  }

  const correction = (span - length) / span / give;
  from.x += x * correction * from.give;
  from.y += y * correction * from.give;
  to.x -= x * correction * to.give;
  to.y -= y * correction * to.give;
};

const drift = (point: Particle, pullX: number, pullY: number, keep: number) => {
  if (point.give === 0) {
    return;
  }

  let x = (point.x - point.beforeX) * keep;
  let y = (point.y - point.beforeY) * keep;
  const speed = Math.hypot(x, y);

  if (speed > TOP_SPEED) {
    x *= TOP_SPEED / speed;
    y *= TOP_SPEED / speed;
  }

  point.beforeX = point.x;
  point.beforeY = point.y;
  point.x += x + pullX;
  point.y += y + pullY;
};

/**
 * Two straps and a rigid card, solved as particles and links. The card is a triangle (the point it
 * hangs from and its two lower corners), so a pull anywhere on it swings and turns it by itself.
 */
export const createLanyard = (layout: LanyardLayout) => {
  const { anchors, drop, reach, rest, width } = layout;
  const half = width / 2;
  const top = particle(rest.x, rest.y, 0.3);
  const left = particle(rest.x - half, rest.y + drop, 0.3);
  const right = particle(rest.x + half, rest.y + drop, 0.3);
  const side = Math.hypot(half, drop);

  const straps = anchors.map((anchor) => {
    const nodes = Array.from({ length: LINKS }, (_, index) => {
      const along = index / LINKS;

      return particle(
        anchor.x + (rest.x - anchor.x) * along,
        anchor.y + (rest.y - anchor.y) * along,
        index === 0 ? 0 : 1,
      );
    });

    return { length: distance(anchor, rest) / LINKS, nodes: [...nodes, top] };
  });

  const particles = new Set([...straps.flatMap(({ nodes }) => nodes), left, right]);
  let grip: { local: Point; target: Point } | null = null;
  let slack = 0;
  let clock = 0;

  const weights = ({ x, y }: Point) => {
    const down = y / drop;
    const across = x / half;

    return [
      [top, 1 - down],
      [left, (down - across) / 2],
      [right, (down + across) / 2],
    ] as const;
  };

  const place = (local: Point) => {
    const spot = { x: 0, y: 0 };

    for (const [corner, weight] of weights(local)) {
      spot.x += corner.x * weight;
      spot.y += corner.y * weight;
    }

    return spot;
  };

  const pull = (local: Point, target: Point) => {
    const corners = weights(local);
    const at = place(local);
    let give = 0;

    for (const [corner, weight] of corners) {
      give += corner.give * weight * weight;
    }

    for (const [corner, weight] of corners) {
      corner.x += ((target.x - at.x) * corner.give * weight * 0.5) / give;
      corner.y += ((target.y - at.y) * corner.give * weight * 0.5) / give;
    }
  };

  const payOut = () => {
    const [first] = straps;
    let wanted = 0;

    if (grip && first) {
      const at = place(grip.local);
      const hook = { x: top.x + grip.target.x - at.x, y: top.y + grip.target.y - at.y };
      const middle = { x: rest.x, y: anchors[0].y };
      wanted = Math.min(reach, Math.max(0, distance(middle, hook) - distance(middle, rest)));
    }

    slack += (wanted - slack) * (wanted > slack ? 0.09 : 0.035);
  };

  const step = ({ breeze, damping, gravity }: LanyardForces) => {
    clock += LANYARD_STEP;
    payOut();

    const keep = Math.exp(-damping * LANYARD_STEP);
    const gust = breeze * (Math.sin(clock * 1.1) + Math.sin(clock * 1.73 + 1) * 0.7);
    const square = LANYARD_STEP * LANYARD_STEP;

    for (const point of particles) {
      drift(point, gust * square, gravity * square, keep);
    }

    for (let round = 0; round < ITERATIONS; round += 1) {
      if (grip) {
        pull(grip.local, grip.target);
      }

      link(top, left, side, false);
      link(top, right, side, false);
      link(left, right, width, false);

      for (const { length, nodes } of straps) {
        for (let index = nodes.length - 1; index > 0; index -= 1) {
          const from = nodes[index - 1];
          const to = nodes[index];

          if (from && to) {
            link(from, to, length + slack / LINKS, true);
          }
        }
      }
    }
  };

  const push = (x: number, y: number) => {
    for (const corner of [left, right]) {
      corner.beforeX -= x * LANYARD_STEP;
      corner.beforeY -= y * LANYARD_STEP;
    }
  };

  const read = () => {
    const x = (left.x + right.x) / 2 - top.x;
    const y = (left.y + right.y) / 2 - top.y;

    return {
      angle: -Math.atan2(x, y),
      speedX: (left.x + right.x - left.beforeX - right.beforeX) / 2 / LANYARD_STEP,
      speedY: (left.y + right.y - left.beforeY - right.beforeY) / 2 / LANYARD_STEP,
      x: top.x,
      y: top.y,
    };
  };

  const toLocal = ({ x, y }: Point) => {
    const { angle } = read();
    const offsetX = x - top.x;
    const offsetY = y - top.y;

    return {
      x: offsetX * Math.cos(angle) + offsetY * Math.sin(angle),
      y: offsetY * Math.cos(angle) - offsetX * Math.sin(angle),
    };
  };

  return {
    grab: (point: Point) => {
      grip = { local: toLocal(point), target: point };
    },
    isHeld: () => grip !== null,
    layout,
    letGo: () => {
      grip = null;
    },
    moveTo: (target: Point) => {
      if (grip) {
        grip.target = target;
      }
    },
    place,
    push,
    read,
    step,
    straps: straps.map(({ nodes }) => nodes),
    toLocal,
  };
};

export type Lanyard = ReturnType<typeof createLanyard>;

/** Draws a strap as one smooth line through its links. */
export const traceStrap = (nodes: readonly Point[]) => {
  const [first] = nodes;
  const last = nodes.at(-1);

  if (!first || !last) {
    return "";
  }

  let path = `M${first.x.toFixed(1)} ${first.y.toFixed(1)}`;

  for (let index = 1; index < nodes.length - 1; index += 1) {
    const from = nodes[index];
    const to = nodes[index + 1];

    if (from && to) {
      path += `Q${from.x.toFixed(1)} ${from.y.toFixed(1)} ${((from.x + to.x) / 2).toFixed(1)} ${((from.y + to.y) / 2).toFixed(1)}`;
    }
  }

  return `${path}L${last.x.toFixed(1)} ${last.y.toFixed(1)}`;
};
