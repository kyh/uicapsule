export interface BinderTuning {
  /** Page width and height in layout pixels. */
  width: number;
  height: number;
  /** Strips each leaf is sliced into. */
  slices: number;
  /** How far the free edge runs ahead of the bound edge, 0–1.5. */
  curl: number;
  /** Seconds a single leaf takes to cross. */
  duration: number;
  /** Where the eye sits relative to the spine, in layout pixels. */
  eye: number;
  /** Seconds between two leaves of a riffle. */
  stagger: number;
}

interface LeafParts {
  slices: { back: HTMLElement[]; front: HTMLElement[]; root: HTMLElement }[];
}

interface Leaf {
  a: number;
  b: number;
  bend: number;
  bendSpeed: number;
  delay: number;
  direction: number;
  speed: number;
  turn: number;
}

interface Grab {
  arm: number;
  halfway: number;
  key: string;
  pointer: number;
}

export interface BinderShade {
  left: HTMLElement;
  right: HTMLElement;
  rings: HTMLElement;
}

export const PERSPECTIVE = 2800;
export const BOUND_WIDTH = 44;

const RING_RADIUS = 24;
const LIGHT_X = -0.35;
const LIGHT_Z = 0.94;
const SETTLED = 0.0015;
const MAX_STEP = 1 / 12;
const SUBSTEP = 1 / 120;

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

export const leafKey = (a: number, b: number) => `${a}:${b}`;

export const sliceEdges = (width: number, slices: number) => [
  0,
  ...Array.from(
    { length: slices },
    (_, index) => BOUND_WIDTH + ((width - BOUND_WIDTH) * index) / (slices - 1),
  ),
];

const turnAt = (turn: number, lean: number, peel: number, reach: number) =>
  clamp(
    turn + lean * 0.36 * reach ** 1.25 * Math.sin(Math.PI * turn) + peel * reach ** 4 * 0.36,
    0,
    1,
  );

interface Pose {
  bend: number;
  peel: number;
  tilt: number;
  turn: number;
}

const profile = (edges: number[], width: number, pose: Pose, side: number) => {
  const points = [{ x: 0, z: 0 }];
  const turns: number[] = [];
  let x = 0;
  let z = 0;

  for (let index = 1; index < edges.length; index += 1) {
    const from = edges[index - 1] ?? 0;
    const to = edges[index] ?? 0;
    const reach = clamp(((from + to) / 2 - BOUND_WIDTH) / (width - BOUND_WIDTH), 0, 1);
    const peel = pose.peel * (1 + side * 0.08);
    const turn = turnAt(pose.turn, pose.bend + side * pose.tilt, peel, reach);

    x += (to - from) * Math.cos(Math.PI * turn);
    z += (to - from) * Math.sin(Math.PI * turn);
    points.push({ x, z });
    turns.push(turn);
  }

  return { points, turns };
};

const shadeOf = (turn: number, back: boolean) => {
  const angle = Math.PI * turn;
  const facing = back ? -1 : 1;
  const light = facing * (Math.sin(angle) * -LIGHT_X + Math.cos(angle) * LIGHT_Z);

  return clamp((LIGHT_Z - light) * (back ? 0.3 : 0.42), 0, 0.42);
};

const shadesOf = (root: HTMLElement, face: string) => [
  ...root.querySelectorAll<HTMLElement>(`[data-shade="${face}"]`),
];

const fade = (elements: HTMLElement[], first: number, second: number) => {
  const [flat, slope] = elements;
  const low = Math.min(first, second);

  if (flat && slope) {
    flat.style.opacity = low.toFixed(4);
    slope.style.opacity = ((Math.max(first, second) - low) / (1 - low)).toFixed(4);
    slope.style.transform = second > first ? "none" : "scaleX(-1)";
  }
};

const createLeaf = (a: number, b: number, waiting: boolean, delay: number) => ({
  a,
  b,
  bend: 0,
  bendSpeed: 0,
  delay,
  direction: waiting ? 1 : -1,
  speed: 0,
  turn: waiting ? 0 : 1,
});

export const createLeafEngine = (onSettle: (first: number, last: number) => void) => {
  const parts = new Map<string, LeafParts>();
  let leaves: Leaf[] = [];
  let shade: BinderShade | null = null;

  let tuning: BinderTuning = {
    curl: 1,
    duration: 0.9,
    eye: 0,
    height: 700,
    slices: 14,
    stagger: 0.09,
    width: 500,
  };

  let edges = sliceEdges(tuning.width, tuning.slices);
  let goal = 0;
  let opened = [0, 0];
  let grab: Grab | null = null;
  let tilt = 0;
  let tiltGoal = 0;
  let peel = 0;
  let peelGoal = 0;
  let frame = 0;
  let last = 0;

  const poseOf = (leaf: Leaf, index: number) => ({
    bend: leaf.bend * tuning.curl,
    peel: leaves.length === 1 && index === 0 ? peel * (leaf.b > goal ? 1 : -1) : 0,
    tilt: tilt * tuning.curl,
    turn: leaf.turn,
  });

  const paintLeaf = (leaf: Leaf, index: number) => {
    const target = parts.get(leafKey(leaf.a, leaf.b));

    if (!target) {
      return { height: 0, reach: tuning.width };
    }

    const pose = poseOf(leaf, index);
    const top = profile(edges, tuning.width, pose, -1);
    const bottom = profile(edges, tuning.width, pose, 1);
    const lift = 0.4 + (leaves.length - index) * 0.5 * (1 - leaf.turn) + index * 0.5 * leaf.turn;
    let previous = 0;

    for (const [at, slice] of target.slices.entries()) {
      const span = (edges[at + 1] ?? 0) - (edges[at] ?? 0);
      const [a, b] = [top.points[at], top.points[at + 1]];
      const [c, d] = [bottom.points[at], bottom.points[at + 1]];

      if (!a || !b || !c || !d) {
        continue;
      }

      const ux = (b.x - a.x + d.x - c.x) / (2 * span);
      const uz = (b.z - a.z + d.z - c.z) / (2 * span);
      const vx = (c.x - a.x + d.x - b.x) / (2 * tuning.height);
      const vz = (c.z - a.z + d.z - b.z) / (2 * tuning.height);
      const x = (a.x + b.x + c.x + d.x) / 4 - (ux * span) / 2 - (vx * tuning.height) / 2;
      const z = (a.z + b.z + c.z + d.z) / 4 - (uz * span) / 2 - (vz * tuning.height) / 2;

      slice.root.style.transform = `matrix3d(${ux},0,${uz},0,${vx},1,${vz},0,${-uz},0,${ux},0,${x},0,${z + lift},1)`;

      const turn = ((top.turns[at] ?? 0) + (bottom.turns[at] ?? 0)) / 2;
      const next = ((top.turns[at + 1] ?? turn) + (bottom.turns[at + 1] ?? turn)) / 2;
      const [start, end] = [at === 0 ? turn : (previous + turn) / 2, (turn + next) / 2];

      fade(slice.front, shadeOf(start, false), shadeOf(end, false));
      fade(slice.back, shadeOf(start, true), shadeOf(end, true));
      previous = turn;
    }

    const tip = bottom.points.at(-1) ?? { x: 0, z: 0 };

    return { height: tip.z, reach: tip.x };
  };

  const paint = () => {
    const tips = leaves.map(paintLeaf);

    if (!shade) {
      return;
    }

    const outer = tips.at(-1) ?? { height: 0, reach: -tuning.width };
    const inner = tips.at(0) ?? { height: 0, reach: tuning.width };
    const cast = clamp((outer.reach + outer.height * 0.6) / tuning.width, 0, 1.02);
    const landing = clamp((-inner.reach + inner.height * 0.12) / tuning.width, 0, 1);

    const near = (height: number) =>
      clamp(height / 60, 0, 1) * (1 - 0.35 * clamp(height / tuning.width, 0, 1));

    shade.right.style.transform = `scaleX(${cast.toFixed(4)})`;
    shade.right.style.opacity = near(outer.height).toFixed(3);
    shade.left.style.transform = `scaleX(${landing.toFixed(4)})`;
    shade.left.style.opacity = near(inner.height).toFixed(3);

    let from = -RING_RADIUS - 4;
    let to = RING_RADIUS + 4;

    for (const [index, leaf] of leaves.entries()) {
      const hole = RING_RADIUS * Math.cos(Math.PI * leaf.turn);
      const reach = tips[index]?.reach ?? 0;

      if (leaf.turn < 0.5) {
        to = Math.min(to, hole, reach);
      } else {
        from = Math.max(from, hole, reach);
      }
    }

    const moving = leaves.some((leaf) => leaf.turn > 0.001 && leaf.turn < 0.999);

    shade.rings.style.clipPath = moving
      ? `inset(-10px calc(50% - ${Math.max(from, to).toFixed(1)}px) -10px calc(50% + ${from.toFixed(1)}px))`
      : "none";
  };

  const project = (leaf: Leaf, turn: number, arm: number) => {
    const reach = profile(edges, tuning.width, { ...poseOf(leaf, -1), peel: 0, turn }, 0).points;
    const at = edges.findIndex((edge) => edge >= arm);
    const [before, after] = [reach[Math.max(0, at - 1)], reach[at === -1 ? reach.length - 1 : at]];

    if (!before || !after) {
      return 0;
    }

    const [from, to] = [
      edges[Math.max(0, at - 1)] ?? 0,
      edges[at === -1 ? edges.length - 1 : at] ?? 1,
    ];

    const mix = to === from ? 0 : clamp((arm - from) / (to - from), 0, 1);
    const x = before.x + (after.x - before.x) * mix;
    const z = before.z + (after.z - before.z) * mix;

    return tuning.eye + ((x - tuning.eye) * PERSPECTIVE) / (PERSPECTIVE - z);
  };

  const solve = (leaf: Leaf, held: Grab) => {
    let low = 0;
    let high = 1;

    for (let step = 0; step < 18; step += 1) {
      const middle = (low + high) / 2;

      if (project(leaf, middle, held.arm) > held.pointer) {
        low = middle;
      } else {
        high = middle;
      }
    }

    return (low + high) / 2;
  };

  const stepHeld = (leaf: Leaf, held: Grab, dt: number) => {
    const before = leaf.turn;
    const follow = 1 - Math.exp(-dt * 34);

    leaf.turn += (solve(leaf, held) - leaf.turn) * follow;
    leaf.speed += ((leaf.turn - before) / Math.max(dt, 0.001) - leaf.speed) * 0.35;
  };

  const stepFree = (leaf: Leaf, dt: number) => {
    const target = leaf.b <= goal ? 1 : 0;

    if (leaf.delay > 0) {
      leaf.delay -= dt;

      return;
    }

    if (leaf.turn !== target) {
      leaf.direction = target > leaf.turn ? 1 : -1;
    }

    const omega = 5.4 / tuning.duration;
    const ease = clamp(0.35 + (1 - Math.abs(target - leaf.turn)) * 1.6, 0.35, 1);

    leaf.speed +=
      ((target - leaf.turn) * omega * omega * ease - 2 * omega * 0.86 * leaf.speed) * dt;
    leaf.turn += leaf.speed * dt;

    if (leaf.turn >= 1 || leaf.turn <= 0) {
      leaf.turn = clamp(leaf.turn, 0, 1);
      leaf.speed = 0;
    }

    if (Math.abs(target - leaf.turn) < SETTLED && Math.abs(leaf.speed) < 0.04) {
      leaf.turn = target;
      leaf.speed = 0;
    }
  };

  const stepBend = (leaf: Leaf, dt: number) => {
    const held = grab?.key === leafKey(leaf.a, leaf.b);
    const progress = leaf.direction > 0 ? leaf.turn : 1 - leaf.turn;
    const lead = held ? 1 : Math.cos(Math.PI * Math.min(1, progress * 1.15)) * 0.95;
    const pull = (leaf.direction * lead - leaf.bend) * 150 - leaf.bendSpeed * 17;

    leaf.bendSpeed += pull * dt;
    leaf.bend += leaf.bendSpeed * dt;
  };

  const step = (dt: number) => {
    tilt += (tiltGoal - tilt) * (1 - Math.exp(-dt * 9));
    peel += (peelGoal - peel) * (1 - Math.exp(-dt * 11));

    if (peelGoal === 0 && peel < 0.004) {
      peel = 0;
    }

    for (const [index, leaf] of leaves.entries()) {
      if (grab !== null && grab.key === leafKey(leaf.a, leaf.b)) {
        stepHeld(leaf, grab, dt);
      } else {
        stepFree(leaf, dt);
      }

      const above = leaves[index - 1];

      if (above && leaf.turn > above.turn) {
        leaf.turn = above.turn;
      }

      stepBend(leaf, dt);
    }
  };

  const landed = (leaf: Leaf) => leaf.turn === 1 && leaf.b <= goal;
  const unturned = (leaf: Leaf) => leaf.turn === 0 && leaf.b > goal;

  const settle = () => {
    if (grab || peel > 0 || peelGoal > 0) {
      return;
    }

    const from = leaves.find((leaf) => !landed(leaf));
    const to = leaves.findLast((leaf) => !unturned(leaf));

    if (from && to && from.a < to.b) {
      if (from !== leaves[0] || to !== leaves.at(-1)) {
        onSettle(from.a, to.b);
      }
    } else if (leaves.length > 0) {
      onSettle(goal, goal);
    }
  };

  const loop = (now: number) => {
    const dt = clamp((now - last) / 1000, 0.001, MAX_STEP);

    last = now;

    const substeps = Math.ceil(dt / SUBSTEP);

    for (let index = 0; index < substeps; index += 1) {
      step(dt / substeps);
    }

    paint();
    frame = leaves.length > 0 && !document.hidden ? requestAnimationFrame(loop) : 0;
    settle();
  };

  const wake = () => {
    if (frame === 0 && leaves.length > 0 && !document.hidden) {
      last = performance.now();
      frame = requestAnimationFrame(loop);
    }
  };

  return {
    attach: (next: BinderShade | null) => {
      shade = next;
    },
    catchLeaf: (pointer: number) => {
      const nearest = leaves
        .map((leaf) => ({ arm: tuning.width * 0.9, leaf }))
        .toSorted(
          (one, two) =>
            Math.abs(project(one.leaf, one.leaf.turn, one.arm) - pointer) -
            Math.abs(project(two.leaf, two.leaf.turn, two.arm) - pointer),
        )
        .at(0);

      if (!nearest) {
        return false;
      }

      grab = {
        arm: nearest.arm,
        halfway: 0.5,
        key: leafKey(nearest.leaf.a, nearest.leaf.b),
        pointer: project(nearest.leaf, nearest.leaf.turn, nearest.arm),
      };
      wake();

      return true;
    },
    configure: (next: BinderTuning) => {
      tuning = next;
      edges = sliceEdges(next.width, next.slices);
      paint();
    },
    grab: ([a, b]: [number, number], arm: number, pointer: number, lean: number) => {
      grab = {
        arm: clamp(arm, tuning.width * 0.3, tuning.width),
        halfway: pointer > 0 ? 0.36 : 0.64,
        key: leafKey(a, b),
        pointer,
      };
      tiltGoal = lean;
      peelGoal = 0;
      wake();
    },
    peel: (amount: number) => {
      peelGoal = amount;
      wake();
    },
    pull: (delta: number, lean: number, direction: number) => {
      if (grab) {
        const { key } = grab;

        grab.pointer += delta;
        tiltGoal = lean;

        for (const leaf of leaves) {
          if (leafKey(leaf.a, leaf.b) === key && direction !== 0) {
            leaf.direction = direction;
          }
        }
      }
    },
    register: (key: string, node: HTMLElement | null) => {
      if (!node) {
        parts.delete(key);

        return;
      }

      parts.set(key, {
        slices: [...node.querySelectorAll<HTMLElement>("[data-slice]")].map((root) => ({
          back: shadesOf(root, "back"),
          front: shadesOf(root, "front"),
          root,
        })),
      });
    },
    release: (velocity: number) => {
      const held = leaves.find((leaf) => grab?.key === leafKey(leaf.a, leaf.b));
      const halfway = grab?.halfway ?? 0.5;

      grab = null;
      tiltGoal = 0;

      if (!held) {
        return null;
      }

      const thrown = -velocity / tuning.width;
      const leaning = held.turn + clamp(thrown * 0.35, -0.7, 0.7);

      held.speed = clamp(thrown * 0.6, -4, 4);
      goal = leaning > halfway ? held.b : held.a;
      wake();

      return goal;
    },
    stop: () => {
      cancelAnimationFrame(frame);
      frame = 0;
    },
    sync: (stops: number[], target: number) => {
      const known = leaves;
      const travelled = goal !== target;
      const pairs = stops.slice(1).map((b, index) => ({ a: stops[index] ?? 0, b }));
      const added = pairs.filter(({ a, b }) => !known.some((leaf) => leaf.a === a && leaf.b === b));

      goal = target;
      leaves = pairs.map(({ a, b }) => {
        const parent = known.find((leaf) => leaf.a <= a && leaf.b >= b);

        if (parent) {
          return parent.a === a && parent.b === b ? parent : { ...parent, a, b };
        }

        const waiting = a >= (opened[1] ?? 0);
        const place = added.findIndex((leaf) => leaf.b === b);
        const order = waiting ? place : added.length - 1 - place;

        return createLeaf(a, b, waiting, travelled ? order * tuning.stagger : 0);
      });
      opened = [stops[0] ?? 0, stops.at(-1) ?? 0];
      paint();
      wake();
      settle();
    },
    wake,
  };
};

export type LeafEngine = ReturnType<typeof createLeafEngine>;
