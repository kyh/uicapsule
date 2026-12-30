export interface Point {
  x: number;
  y: number;
}

interface Pose extends Point {
  angle: number;
}

interface Grip {
  from: Point;
  local: Point;
  to: Point;
}

export interface CardBody extends Pose {
  away: number;
  entering: boolean;
  grip: Grip | null;
  halfHeight: number;
  halfWidth: number;
  home: Pose;
  id: string;
  knockedAt: number;
  lift: number;
  phase: number;
  previous: Pose;
  radius: number;
  spin: number;
  vx: number;
  vy: number;
}

export interface CardForces {
  /** How much speed survives a collision, 0 to 1. */
  bounce: number;
  /** Settles without flinging, swaying or bouncing. */
  calm: boolean;
  /** Strength of the pull back to a card's own spot. */
  drift: number;
  /** Pixels a resting card sways. */
  float: number;
  /** Pixels per second squared a held card hangs with, and how hard it is to stop. */
  weight: number;
}

interface Contact {
  a: CardBody;
  b: CardBody | null;
  closing: number;
  nx: number;
  ny: number;
  x: number;
  y: number;
}

interface Overlap extends Point {
  depth: number;
  nx: number;
  ny: number;
}

const SUBSTEPS = 6;
const MAX_SPEED = 3400;
const MAX_SPIN = 11;
const HANG = 900;
const LIFT = 0.05;
const KNOCK = 110;
const KNOCK_GAP = 0.18;
const REST_SPEED = 45;
const STACK_DEPTH = 6;

const SIGNS = [
  [-1, -1],
  [1, -1],
  [1, 1],
  [-1, 1],
] as const;

export const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

const smooth = (from: number, to: number, value: number) => {
  const t = clamp((value - from) / (to - from), 0, 1);

  return t * t * (3 - 2 * t);
};

const nearestTurn = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));

const toWorld = (body: CardBody, x: number, y: number) => {
  const cos = Math.cos(body.angle);
  const sin = Math.sin(body.angle);

  return { x: body.x + x * cos - y * sin, y: body.y + x * sin + y * cos };
};

const toLocal = (body: CardBody, point: Point) => {
  const cos = Math.cos(body.angle);
  const sin = Math.sin(body.angle);
  const dx = point.x - body.x;
  const dy = point.y - body.y;

  return { x: dx * cos + dy * sin, y: dy * cos - dx * sin };
};

export const scaleOf = (body: CardBody) => 1 + body.lift * LIFT;

const massOf = (body: CardBody) => (body.halfWidth * body.halfHeight) / 12_000;

const inertiaOf = (body: CardBody) =>
  (massOf(body) * (body.halfWidth * body.halfWidth + body.halfHeight * body.halfHeight)) / 3;

const coreOf = (body: CardBody) => {
  const radius = Math.min(body.radius, body.halfWidth, body.halfHeight);

  return { height: body.halfHeight - radius, radius, width: body.halfWidth - radius };
};

const cornersOf = (body: CardBody) => {
  const core = coreOf(body);

  return SIGNS.map(([x, y]) => toWorld(body, x * core.width, y * core.height));
};

const nearestOnCore = (body: CardBody, point: Point) => {
  const core = coreOf(body);
  const local = toLocal(body, point);
  const inside = Math.abs(local.x) < core.width && Math.abs(local.y) < core.height;

  const near = toWorld(
    body,
    clamp(local.x, -core.width, core.width),
    clamp(local.y, -core.height, core.height),
  );

  return { distance: inside ? 0 : Math.hypot(point.x - near.x, point.y - near.y), near };
};

const reachAlong = (body: CardBody, nx: number, ny: number) => {
  const core = coreOf(body);
  const cos = Math.cos(body.angle);
  const sin = Math.sin(body.angle);

  return (
    Math.abs(nx * cos + ny * sin) * core.width +
    Math.abs(ny * cos - nx * sin) * core.height +
    core.radius
  );
};

const deepOverlap = (a: CardBody, b: CardBody) => {
  const best = { depth: Number.POSITIVE_INFINITY, nx: 0, ny: 1 };

  for (const turn of [a.angle, a.angle + Math.PI / 2, b.angle, b.angle + Math.PI / 2]) {
    const nx = Math.cos(turn);
    const ny = Math.sin(turn);
    const gap = (b.x - a.x) * nx + (b.y - a.y) * ny;
    const depth = reachAlong(a, nx, ny) + reachAlong(b, nx, ny) - Math.abs(gap);

    if (depth < best.depth) {
      best.depth = depth;
      best.nx = gap < 0 ? -nx : nx;
      best.ny = gap < 0 ? -ny : ny;
    }
  }

  return { ...best, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } satisfies Overlap;
};

const overlapOf = (a: CardBody, b: CardBody) => {
  const span = Math.hypot(a.halfWidth, a.halfHeight) + Math.hypot(b.halfWidth, b.halfHeight);

  if (Math.hypot(a.x - b.x, a.y - b.y) > span) {
    return null;
  }

  const reach = coreOf(a).radius + coreOf(b).radius;

  const pairs = [
    ...cornersOf(a).map((corner) => {
      const { distance, near } = nearestOnCore(b, corner);

      return { distance, onA: corner, onB: near };
    }),
    ...cornersOf(b).map((corner) => {
      const { distance, near } = nearestOnCore(a, corner);

      return { distance, onA: near, onB: corner };
    }),
  ];

  const closest = Math.min(...pairs.map((pair) => pair.distance));

  if (closest >= reach) {
    return null;
  }

  if (closest < 0.5) {
    return deepOverlap(a, b);
  }

  const touching = pairs.filter((pair) => pair.distance < closest + 1.5);
  const sum = { nx: 0, ny: 0, x: 0, y: 0 };

  for (const { distance, onA, onB } of touching) {
    sum.nx += (onB.x - onA.x) / distance;
    sum.ny += (onB.y - onA.y) / distance;
    sum.x += (onA.x + onB.x) / 2;
    sum.y += (onA.y + onB.y) / 2;
  }

  const length = Math.hypot(sum.nx, sum.ny) || 1;

  return {
    depth: reach - closest,
    nx: sum.nx / length,
    ny: sum.ny / length,
    x: sum.x / touching.length,
    y: sum.y / touching.length,
  };
};

const velocityAt = (body: CardBody, x: number, y: number) => ({
  x: body.vx - body.spin * (y - body.y),
  y: body.vy + body.spin * (x - body.x),
});

const leverOf = (body: CardBody, contact: Pick<Contact, "nx" | "ny" | "x" | "y">) =>
  (contact.x - body.x) * contact.ny - (contact.y - body.y) * contact.nx;

const yieldOf = (body: CardBody, lever: number) =>
  1 / massOf(body) + (lever * lever) / inertiaOf(body);

const closingSpeed = (contact: Omit<Contact, "closing">) => {
  const a = velocityAt(contact.a, contact.x, contact.y);
  const b = contact.b ? velocityAt(contact.b, contact.x, contact.y) : { x: 0, y: 0 };

  return (a.x - b.x) * contact.nx + (a.y - b.y) * contact.ny;
};

const shift = (body: CardBody, contact: Overlap, amount: number) => {
  body.x += (contact.nx * amount) / massOf(body);
  body.y += (contact.ny * amount) / massOf(body);
  body.angle += (leverOf(body, contact) * amount) / inertiaOf(body);
};

const strike = (body: CardBody, at: Pick<Contact, "nx" | "ny" | "x" | "y">, amount: number) => {
  body.vx += (at.nx * amount) / massOf(body);
  body.vy += (at.ny * amount) / massOf(body);
  body.spin += (leverOf(body, at) * amount) / inertiaOf(body);
};

const holdGrip = (body: CardBody, grip: Grip, progress: number) => {
  const target = {
    x: grip.from.x + (grip.to.x - grip.from.x) * progress,
    y: grip.from.y + (grip.to.y - grip.from.y) * progress,
  };

  const scale = scaleOf(body);
  const held = toWorld(body, grip.local.x * scale, grip.local.y * scale);
  const dx = target.x - held.x;
  const dy = target.y - held.y;
  const distance = Math.hypot(dx, dy);

  if (distance > 0.001) {
    const contact = { depth: distance, nx: dx / distance, ny: dy / distance, ...held };

    shift(body, contact, distance / yieldOf(body, leverOf(body, contact)));
  }

  const settled = toWorld(body, grip.local.x * scale, grip.local.y * scale);
  body.x += target.x - settled.x;
  body.y += target.y - settled.y;
};

export const createCardWorld = () => {
  const knocks: { id: string; strength: number }[] = [];
  const bodies = new Map<string, CardBody>();
  const bounds = { height: 0, width: 0 };
  const lean = { x: 0, y: 0 };
  const engine = { level: 0 };
  const stacked = new Set<string>();
  let clock = 0;

  const restack = () => {
    const resting = [...bodies.values()].map((body) => ({ ...body, ...body.home }));
    stacked.clear();

    for (const [index, a] of resting.entries()) {
      for (const b of resting.slice(index + 1)) {
        if ((overlapOf(a, b)?.depth ?? 0) > STACK_DEPTH) {
          stacked.add(`${a.id} ${b.id}`);
        }
      }
    }
  };

  const knock = (body: CardBody | null, speed: number) => {
    if (!body || speed < KNOCK) {
      return;
    }

    if (speed > KNOCK * 2) {
      body.away = Math.min(body.away, 0.2);
    }

    if (clock - body.knockedAt > KNOCK_GAP) {
      body.knockedAt = clock;
      knocks.push({ id: body.id, strength: speed });
    }
  };

  const pull = (body: CardBody, forces: CardForces, order: number, h: number) => {
    body.away += h;
    body.previous = { angle: body.angle, x: body.x, y: body.y };

    if (body.grip) {
      const { local } = body.grip;
      const offset = nearestTurn(body.home.angle - body.angle);
      body.vy += (forces.calm ? 0 : HANG * forces.weight) * h;
      body.spin += (offset * (local.y > 0 ? 130 : 75) - body.spin * 7) * h;

      return;
    }

    const homing = forces.calm ? 1 : smooth(0.3, 1.5, body.away);
    const pace = forces.calm ? 9 : 3.6 * Math.sqrt(forces.drift);
    const sway = forces.calm ? 0 : forces.float;
    const reach = forces.calm ? 0 : (order + 1) * 20;

    const goal = {
      x: body.home.x + lean.x * reach + Math.sin(clock * 0.7 + body.phase) * sway,
      y: body.home.y + lean.y * reach + Math.cos(clock * 0.9 + body.phase * 1.7) * sway,
    };

    const drag = 0.7 / forces.weight;
    const damping = drag + homing * pace * (forces.calm ? 2 : 1.7);
    const stiffness = homing * pace * pace;

    const turn = nearestTurn(
      body.home.angle + Math.sin(clock * 0.6 + body.phase * 2.3) * sway * 0.0022 - body.angle,
    );

    body.vx += ((goal.x - body.x) * stiffness - body.vx * damping) * h;
    body.vy += ((goal.y - body.y) * stiffness - body.vy * damping) * h;
    body.spin += (turn * (9 + stiffness * 2.6) - body.spin * (1.8 + damping * 1.2)) * h;

    if (engine.level > 0 && !forces.calm) {
      const buzz = clock * 95 + body.phase * 9;
      body.vx += Math.sin(buzz) * 15_000 * engine.level * h;
      body.vy += Math.cos(buzz * 1.13) * 15_000 * engine.level * h;
    }
  };

  const separate = (contacts: Contact[]) => {
    const all = [...bodies.values()];

    for (const [index, a] of all.entries()) {
      for (const b of all.slice(index + 1)) {
        const hit = stacked.has(`${a.id} ${b.id}`) ? null : overlapOf(a, b);

        if (hit) {
          const { depth, nx, ny, x, y } = hit;
          const contact = { a, b, nx, ny, x, y };
          const amount = depth / (yieldOf(a, leverOf(a, hit)) + yieldOf(b, leverOf(b, hit)));
          contacts.push({ ...contact, closing: closingSpeed(contact) });
          shift(a, hit, -amount);
          shift(b, hit, amount);
        }
      }
    }
  };

  const contain = (contacts: Contact[]) => {
    for (const body of bodies.values()) {
      const top = body.y - reachAlong(body, 0, -1);

      if (body.entering) {
        body.entering = top < 0;
      }

      if (!body.grip) {
        const walls = [
          { nx: -1, ny: 0, out: -body.x },
          { nx: 1, ny: 0, out: body.x - bounds.width },
          { nx: 0, ny: 1, out: body.y - bounds.height },
          { nx: 0, ny: -1, out: body.entering ? Number.NEGATIVE_INFINITY : -body.y },
        ];

        for (const { nx, ny, out } of walls) {
          const depth = out + reachAlong(body, nx, ny);

          if (depth > 0) {
            const { radius } = coreOf(body);
            const corners = cornersOf(body);
            const furthest = Math.max(...corners.map((corner) => corner.x * nx + corner.y * ny));

            const edge = corners.filter((corner) => corner.x * nx + corner.y * ny > furthest - 1.5);

            const x = edge.reduce((sum, corner) => sum + corner.x, 0) / edge.length + nx * radius;
            const y = edge.reduce((sum, corner) => sum + corner.y, 0) / edge.length + ny * radius;
            const hit = { depth, nx, ny, x, y };
            const contact = { a: body, b: null, nx, ny, x, y };
            contacts.push({ ...contact, closing: closingSpeed(contact) });
            shift(body, hit, -depth / yieldOf(body, leverOf(body, hit)));
          }
        }
      }
    }
  };

  const rebound = (contact: Contact, bounce: number) => {
    const { a, b, closing } = contact;
    const speed = closingSpeed(contact);
    const wanted = closing > REST_SPEED ? -closing * bounce : 0;

    if (speed > wanted) {
      const give = yieldOf(a, leverOf(a, contact)) + (b ? yieldOf(b, leverOf(b, contact)) : 0);
      const amount = (speed - wanted) / give;
      strike(a, contact, -amount);

      if (b) {
        strike(b, contact, amount);
      }

      const side = { nx: -contact.ny, ny: contact.nx, x: contact.x, y: contact.y };
      const slip = closingSpeed({ a, b, ...side });
      const grab = yieldOf(a, leverOf(a, side)) + (b ? yieldOf(b, leverOf(b, side)) : 0);
      const rub = clamp(slip / grab, -amount * 0.35, amount * 0.35);
      strike(a, side, -rub);

      if (b) {
        strike(b, side, rub);
      }
    }

    knock(a, closing);
    knock(b, closing);
  };

  const substep = (forces: CardForces, progress: number, h: number) => {
    const contacts: Contact[] = [];
    clock += h;

    for (const [order, body] of [...bodies.values()].entries()) {
      pull(body, forces, order, h);
      body.x += body.vx * h;
      body.y += body.vy * h;
      body.angle += body.spin * h;
    }

    separate(contacts);
    contain(contacts);

    for (const body of bodies.values()) {
      if (body.grip) {
        holdGrip(body, body.grip, progress);
      }

      const fastest = body.grip ? MAX_SPEED * 2 : MAX_SPEED;
      body.vx = clamp((body.x - body.previous.x) / h, -fastest, fastest);
      body.vy = clamp((body.y - body.previous.y) / h, -fastest, fastest);
      body.spin = clamp((body.angle - body.previous.angle) / h, -MAX_SPIN, MAX_SPIN);
    }

    for (const contact of contacts) {
      rebound(contact, forces.calm ? 0 : forces.bounce);
    }
  };

  return {
    bodies,
    drop: (id: string) => {
      bodies.delete(id);
      restack();
    },
    grab: (id: string, point: Point) => {
      const body = bodies.get(id);

      if (body) {
        const local = toLocal(body, point);
        const scale = scaleOf(body);
        body.grip = {
          from: point,
          local: { x: local.x / scale, y: local.y / scale },
          to: point,
        };
      }
    },
    leanTo: (x: number, y: number) => {
      lean.x = x;
      lean.y = y;
    },
    moveTo: (id: string, point: Point) => {
      const grip = bodies.get(id)?.grip;

      if (grip) {
        grip.to = point;
      }
    },
    place: (
      id: string,
      { height, radius, width, ...home }: Pose & { height: number; radius: number; width: number },
      start?: Partial<Pose>,
    ) => {
      const known = bodies.get(id);

      if (known) {
        known.x += home.x - known.home.x;
        known.y += home.y - known.home.y;
        known.home = home;
        known.halfHeight = height / 2;
        known.halfWidth = width / 2;
        known.radius = radius;
        restack();

        return;
      }

      const pose = { ...home, ...start };

      bodies.set(id, {
        ...pose,
        away: 9,
        entering: pose.y < height / 2,
        grip: null,
        halfHeight: height / 2,
        halfWidth: width / 2,
        home,
        id,
        knockedAt: clock,
        lift: 0,
        phase: bodies.size * 2.1,
        previous: pose,
        radius,
        spin: 0,
        vx: 0,
        vy: 0,
      });
      restack();
    },
    push: (id: string, vx: number, vy: number, spin = 0) => {
      const body = bodies.get(id);

      if (body) {
        body.vx = clamp(body.vx + vx, -MAX_SPEED, MAX_SPEED);
        body.vy = clamp(body.vy + vy, -MAX_SPEED, MAX_SPEED);
        body.spin = clamp(body.spin + spin, -MAX_SPIN, MAX_SPIN);
        body.away = 0;
      }
    },
    release: (id: string, velocity: Point) => {
      const body = bodies.get(id);

      if (body?.grip) {
        const held = toWorld(body, body.grip.local.x, body.grip.local.y);
        const speed = Math.hypot(velocity.x, velocity.y);
        const limit = speed > MAX_SPEED ? MAX_SPEED / speed : 1;
        body.vx = velocity.x * limit + body.spin * (held.y - body.y);
        body.vy = velocity.y * limit - body.spin * (held.x - body.x);
        body.away = speed > 120 ? 0 : 0.5;
        body.grip = null;
      }
    },
    resize: (width: number, height: number) => {
      bounds.width = width;
      bounds.height = height;
    },
    rev: (level: number) => {
      engine.level = level;
    },
    step: (seconds: number, forces: CardForces) => {
      const h = seconds / SUBSTEPS;

      for (const index of Array.from({ length: SUBSTEPS }).keys()) {
        substep(forces, (index + 1) / SUBSTEPS, h);
      }

      for (const body of bodies.values()) {
        body.lift += ((body.grip ? 1 : 0) - body.lift) * (1 - Math.exp(-seconds * 16));

        if (body.grip) {
          body.grip.from = body.grip.to;
        }
      }

      return knocks.splice(0);
    },
  };
};

export type CardWorld = ReturnType<typeof createCardWorld>;
