import type { Point } from "./cut-paper";
import type { CutLetter, CutRow } from "./cut-word";

export interface CatTask {
  index: number;
  kind: "scratch" | "swat";
  point: Point;
}

interface CatStroke {
  from: Point;
  hasLanded: boolean;
  side: number;
  task: CatTask;
  time: number;
}

export interface CatState {
  arm: number;
  blink: number;
  ear: number;
  facing: number;
  gait: number;
  goal: number;
  headX: number;
  headY: number;
  lookX: number;
  lookY: number;
  next: CatTask | undefined;
  nextBlink: number;
  paw: Point;
  peek: number;
  pupil: number;
  row: number;
  spin: number;
  stroke: CatStroke | undefined;
  sway: number;
  task: CatTask | undefined;
  vx: number;
  vy: number;
  wait: number;
  x: number;
  y: number;
}

export interface CatWorld {
  isStill: boolean;
  letters: CutLetter[];
  pointer: Point | undefined;
  rows: CutRow[];
  speed: number;
}

const TAU = Math.PI * 2;
const HEAD_REACH = 118;
const BODY_REACH = 74;
const SHOULDER = 58;
const ARRIVED = 24;

export const BODY_PATH =
  "M-150 24 C-152 -10 -124 -26 -88 -22 C-52 -18 -22 -4 10 -8 C40 -12 62 -30 94 -28 C126 -26 146 -2 144 32 C142 66 126 98 104 114 C68 132 20 112 -20 108 C-60 106 -88 130 -120 120 C-148 106 -150 64 -150 24 Z";

export const HEAD_PATH =
  "M-60 -8 C-60 -36 -38 -50 0 -50 C38 -50 60 -36 60 -8 L76 6 L60 13 L69 28 L49 29 C35 45 18 51 0 51 C-18 51 -35 45 -49 29 L-69 28 L-60 13 L-76 6 Z";

export const EAR_PATH = "M-57 -14 L-61 -92 L-36 -70 L-8 -44 Z";
export const EAR_INSIDE_PATH = "M-49 -36 L-52 -72 L-26 -47 Z";
export const EYE_PATH = "M-24 3 C-14 -14 10 -17 24 -5 C18 13 -6 20 -24 3 Z";
export const EYE_X = 27;

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
const lerp = (from: number, to: number, t: number) => from + (to - from) * t;

const approach = (value: number, target: number, rate: number, dt: number) =>
  target + (value - target) * Math.exp(-rate * dt);

const spring = (
  { value, velocity }: { value: number; velocity: number },
  target: number,
  { damping, stiffness }: { damping: number; stiffness: number },
  dt: number,
) => {
  const next = velocity + ((target - value) * stiffness - velocity * damping) * dt;

  return { value: value + next * dt, velocity: next };
};

const SCREEN_ROW: CutRow = { left: 0, right: 0, top: 0 };

const roam = ({ left, right }: CutRow, t: number) => {
  const low = left + BODY_REACH;
  const high = right - BODY_REACH;

  return low < high ? lerp(low, high, t) : (left + right) / 2 + (t - 0.5) * 60;
};

export const createCat = (rows: CutRow[]) => {
  const row = rows[0] ?? SCREEN_ROW;
  const x = roam(row, 0.3);

  const cat: CatState = {
    arm: 0,
    blink: 0,
    ear: 0,
    facing: 1,
    gait: 0,
    goal: x,
    headX: x + HEAD_REACH,
    headY: row.top - 58,
    lookX: 0,
    lookY: 0,
    next: undefined,
    nextBlink: 1.6,
    paw: { x, y: row.top },
    peek: 1,
    pupil: 5,
    row: 0,
    spin: 0,
    stroke: undefined,
    sway: 0,
    task: undefined,
    vx: 0,
    vy: 0,
    wait: 1.4,
    x,
    y: row.top,
  };

  return cat;
};

export const settleCat = (cat: CatState, rows: CutRow[]) => {
  const row = Math.min(cat.row, rows.length - 1);
  const { left, right, top } = rows[row] ?? SCREEN_ROW;
  const isLost = cat.x < left - BODY_REACH || cat.x > right + BODY_REACH;
  const fresh = createCat(rows);

  return isLost
    ? fresh
    : {
        ...cat,
        arm: 0,
        goal: clamp(cat.goal, left, right),
        next: undefined,
        row,
        stroke: undefined,
        task: undefined,
        y: top,
      };
};

const isSame = (a: CatTask | undefined, b: CatTask) =>
  a?.index === b.index && a.kind === "swat" && b.kind === "swat";

export const requestTask = (cat: CatState, task: CatTask) => {
  if (isSame(cat.next ?? cat.stroke?.task ?? cat.task, task)) {
    return cat;
  }

  return cat.stroke ? { ...cat, next: task } : { ...cat, task };
};

const easeIn = (t: number) => t * t;
const easeOut = (t: number) => 1 - (1 - t) ** 3;
const easeBoth = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2);

const LANDS_AT = 0.27;
const ENDS_AT = { scratch: 0.98, swat: 0.7 };
const SCRATCH_LENGTH = 92;

const strokePath = ({ from, side, task, time }: CatStroke, letter: CutLetter, shoulder: Point) => {
  const at = (x: number, y: number) => ({ x: letter.cx + side * x, y: letter.top + y });
  const isScratch = task.kind === "scratch";
  const contact = isScratch ? task.point : at(-letter.width * 0.2, 46);

  const raised = isScratch
    ? { x: contact.x - side * 34, y: Math.min(contact.y - 90, letter.top - 40) }
    : at(-letter.width * 0.2 - 34, -92);

  const through = isScratch
    ? { x: contact.x + side * 24, y: contact.y + SCRATCH_LENGTH }
    : at(letter.width * 0.36, 84);

  const keys = [
    { ease: easeOut, point: from, until: 0 },
    { ease: easeOut, point: raised, until: 0.17 },
    { ease: easeIn, point: contact, until: LANDS_AT },
    { ease: easeOut, point: through, until: isScratch ? 0.52 : 0.41 },
    { ease: easeBoth, point: through, until: isScratch ? 0.64 : 0.44 },
    { ease: easeBoth, point: shoulder, until: ENDS_AT[task.kind] },
  ];

  const index = Math.max(
    1,
    keys.findIndex(({ until }) => time <= until),
  );

  const start = keys[index - 1];
  const end = keys[index];

  if (!start || !end || time > ENDS_AT[task.kind]) {
    return shoulder;
  }

  const t = end.ease(clamp((time - start.until) / (end.until - start.until), 0, 1));

  return { x: lerp(start.point.x, end.point.x, t), y: lerp(start.point.y, end.point.y, t) };
};

const shoulderOf = ({ facing, x, y }: Pick<CatState, "facing" | "x" | "y">) => ({
  x: x + facing * SHOULDER,
  y: y - 12,
});

const sideOf = (cat: CatState, letter: CutLetter) => (letter.cx < cat.x ? -1 : 1);

const patrol = (cat: CatState, row: CutRow, isResting: boolean, step: number) => {
  const wait = isResting ? cat.wait - step : cat.wait;

  return wait <= 0 && isResting
    ? { goal: roam(row, Math.random()), wait: 1.2 + Math.random() * 2.6 }
    : { goal: cat.goal, wait };
};

const headingOf = (cat: CatState, side: number, vx: number) => {
  if (cat.stroke) {
    return cat.stroke.side;
  }

  if (side !== 0 && Math.abs(vx) < 40) {
    return side;
  }

  return Math.sign(Math.abs(vx) > 14 ? vx : cat.facing) || 1;
};

const goalOf = (cat: CatState, letter: CutLetter | undefined) => {
  if (cat.stroke) {
    return cat.x;
  }

  return letter ? letter.cx - sideOf(cat, letter) * (SHOULDER + 34) : cat.goal;
};

const PATROL = { pull: 2.2, rate: 5 };
const DASH = { pull: 11, rate: 16 };

const travel = (cat: CatState, world: CatWorld, dt: number) => {
  const letter = cat.task && world.letters[cat.task.index];
  const row = world.rows[letter?.row ?? cat.row] ?? SCREEN_ROW;
  const goal = goalOf(cat, letter);
  const limit = letter ? 1500 : 92 * world.speed;
  const { pull, rate } = letter ? DASH : PATROL;
  const vx = approach(cat.vx, clamp((goal - cat.x) * pull, -limit, limit), rate, dt);
  const x = cat.x + vx * dt;
  const isResting = !letter && Math.abs(goal - x) < ARRIVED;

  const hop = spring(
    { value: cat.y, velocity: cat.vy },
    row.top,
    { damping: 24, stiffness: 170 },
    dt,
  );

  const turn = spring(
    { value: cat.facing, velocity: cat.spin },
    headingOf(cat, letter ? sideOf(cat, letter) : 0, vx),
    { damping: 19, stiffness: 190 },
    dt,
  );

  return {
    ...cat,
    ...patrol(cat, row, isResting, dt * world.speed),
    facing: turn.value,
    gait: cat.gait + clamp(vx / 24, -21, 21) * dt * Math.sign(cat.facing || 1),
    row: letter?.row ?? cat.row,
    spin: turn.velocity,
    sway: cat.sway + dt * (letter ? 5.2 : 2),
    vx,
    vy: hop.velocity,
    x,
    y: hop.value,
  };
};

const strike = (cat: CatState, world: CatWorld, dt: number) => {
  const { task } = cat;
  const letter = task ? world.letters[task.index] : undefined;
  const shoulder = shoulderOf(cat);

  if (!task || !letter) {
    return {
      cat: { ...cat, arm: 0, next: undefined, paw: shoulder, stroke: undefined, task: undefined },
      landed: undefined,
    };
  }

  if (!cat.stroke) {
    const side = sideOf(cat, letter);
    const gap = Math.abs(letter.cx - side * (SHOULDER + 34) - cat.x);
    const isReady = gap < ARRIVED && Math.abs(cat.y - (world.rows[letter.row]?.top ?? 0)) < 40;

    return {
      cat: isReady
        ? { ...cat, stroke: { from: shoulder, hasLanded: false, side, task, time: 0 } }
        : { ...cat, arm: 0, paw: shoulder },
      landed: undefined,
    };
  }

  const time = cat.stroke.time + dt;
  const hasLanded = time >= LANDS_AT;
  const stroke = { ...cat.stroke, hasLanded, time };
  const paw = strokePath(stroke, letter, shoulder);
  const landed = hasLanded && !cat.stroke.hasLanded ? stroke : undefined;
  const isOver = time >= ENDS_AT[task.kind];
  const canSwitch = cat.next !== undefined && time > (task.kind === "swat" ? 0.44 : 0.64);

  if (isOver || canSwitch) {
    return {
      cat: {
        ...cat,
        arm: isOver ? 0 : 1,
        goal: cat.x,
        next: undefined,
        paw: shoulder,
        stroke: undefined,
        task: cat.next,
        wait: 1.1,
      },
      landed,
    };
  }

  return { cat: { ...cat, arm: 1, paw, stroke }, landed };
};

const watch = (cat: CatState, world: CatWorld, dt: number) => {
  const letter = cat.task ? world.letters[cat.task.index] : undefined;
  const isMoving = Math.abs(cat.vx) > 30;
  const ahead = { x: cat.headX + cat.facing * (isMoving ? 200 : 40), y: cat.headY + 50 };
  const target = letter ? { x: letter.cx, y: letter.top + 70 } : (world.pointer ?? ahead);
  const peek = letter ? 1 : Number(!isMoving);
  const nextBlink = cat.nextBlink - dt;
  const isBlinking = nextBlink < 0;

  return {
    ...cat,
    blink: isBlinking ? Math.sin(clamp(-nextBlink / 0.2, 0, 1) * Math.PI) : 0,
    ear: isBlinking ? -nextBlink / 0.2 : 0,
    headX: approach(
      cat.headX,
      cat.x + cat.facing * (HEAD_REACH + (letter ? 6 : 0)),
      isMoving ? 16 : 9,
      dt,
    ),
    headY: approach(cat.headY, cat.y - 30 - cat.peek * 34, 14, dt),
    lookX: approach(cat.lookX, clamp((target.x - cat.headX) / 230, -1, 1), 13, dt),
    lookY: approach(cat.lookY, clamp((target.y - cat.headY) / 190, -1, 1), 13, dt),
    nextBlink: nextBlink < -0.2 ? 1.6 + Math.random() * 3.6 : nextBlink,
    peek: approach(cat.peek, peek, 5, dt),
    pupil: approach(cat.pupil, letter ? 11 : 5, 12, dt),
  };
};

export const advanceCat = (cat: CatState, world: CatWorld, dt: number) => {
  const { cat: struck, landed } = world.isStill
    ? { cat, landed: undefined }
    : strike(travel(cat, world, dt), world, dt);

  return { cat: watch(struck, world, dt), landed };
};

const px = (value: number) => `${value.toFixed(2)}px`;
const move = (x: number, y: number) => `translate(${px(x)},${px(y)})`;
const xy = ({ x, y }: Point) => `${x.toFixed(1)} ${y.toFixed(1)}`;

const limb = (spine: Point[], widths: [number, number]) => {
  const last = spine.length - 1;

  const rim = (side: number) =>
    spine.map((point, index) => {
      const before = spine[Math.max(0, index - 1)] ?? point;
      const after = spine[Math.min(last, index + 1)] ?? point;
      const length = Math.hypot(after.x - before.x, after.y - before.y) || 1;
      const rough = ((index * 7) % 5) * 0.32 - 0.6;
      const cap = Math.min(1, 0.55 + Math.min(index, last - index) * 0.32);
      const half = (lerp(widths[0], widths[1], index / last) / 2) * cap + rough;

      return {
        x: point.x - ((after.y - before.y) / length) * half * side,
        y: point.y + ((after.x - before.x) / length) * half * side,
      };
    });

  return `M${[...rim(1), ...rim(-1).toReversed()].map(xy).join("L")}Z`;
};

const bend = (from: Point, control: Point, to: Point, steps: number) =>
  Array.from({ length: steps + 1 }, (_, index) => {
    const t = index / steps;

    const at = (key: "x" | "y") =>
      (1 - t) ** 2 * from[key] + 2 * (1 - t) * t * control[key] + t * t * to[key];

    return { x: at("x"), y: at("y") };
  });

const LEGS = [
  { hip: 104, knee: 14, phase: 0 },
  { hip: 74, knee: 14, phase: Math.PI },
  { hip: -92, knee: -26, phase: Math.PI * 1.2 },
  { hip: -124, knee: -26, phase: Math.PI * 0.2 },
];

const FLOOR = 205;

const legPath = (gait: number, stride: number) =>
  LEGS.map(({ hip, knee, phase }) => {
    const swing = gait + phase;

    const foot = {
      x: hip + Math.cos(swing) * 30 * stride,
      y: FLOOR - Math.max(0, -Math.sin(swing)) * 22 * stride,
    };

    const control = { x: (hip + foot.x) / 2 + knee, y: 150 };

    const toe = `M${[
      [23, 7],
      [25, 0],
      [16, -9],
      [-13, -10],
      [-15, 7],
    ]
      .map(([x = 0, y = 0]) => xy({ x: foot.x + x, y: foot.y + y }))
      .join("L")}Z`;

    return limb(bend({ x: hip, y: 74 }, control, foot, 6), [44, 24]) + toe;
  }).join("");

const TAIL_JOINTS = 14;

const tailPath = (sway: number, stride: number) => {
  const spine: Point[] = [{ x: -128, y: 22 }];

  for (let joint = 0; joint < TAIL_JOINTS; joint += 1) {
    const last = spine.at(-1) ?? { x: 0, y: 0 };
    const along = joint / TAIL_JOINTS;
    const lift = -Math.PI / 2 - 0.62 * (1 - along) + along * along * 1.1;
    const angle = lift + Math.sin(sway - joint * 0.42) * (0.12 + along * (0.62 - stride * 0.2));

    spine.push({ x: last.x + Math.cos(angle) * 14.5, y: last.y + Math.sin(angle) * 14.5 });
  }

  return limb(spine, [28, 19]);
};

const degrees = (value: number) => `rotate(${value.toFixed(2)}deg)`;

export const poseCat = (cat: CatState) => {
  const stride = clamp(Math.abs(cat.vx) / 90, 0, 1);
  const shoulder = shoulderOf(cat);
  const bob = Math.sin(cat.gait * 2) * 2.4 * stride;
  const twitch = Math.sin(clamp(cat.ear, 0, 1) * TAU) * 9;
  const reach = Math.hypot(cat.paw.x - shoulder.x, cat.paw.y - shoulder.y);

  const elbow = {
    x: (shoulder.x + cat.paw.x) / 2,
    y: Math.min(shoulder.y, cat.paw.y) - clamp(reach * 0.35, 0, 54),
  };

  const lean = Math.atan2(cat.paw.x - elbow.x, cat.paw.y - elbow.y);
  const gaze = move(cat.lookX * 9, cat.lookY * 5 - 1);

  return {
    arm: limb(bend(shoulder, elbow, cat.paw, 10), [42, 30]),
    armOpacity: cat.arm > 0 && reach > 6 ? 1 : 0,
    body: `${move(cat.x, cat.y + bob)} scaleX(${cat.facing.toFixed(3)})`,
    earLeft: degrees(twitch - cat.lookX * 3),
    earRight: degrees(-cat.lookX * 3),
    gaze,
    head: `${move(cat.headX, cat.headY - bob)} ${degrees(cat.lookX * 5 + (cat.stroke ? cat.stroke.side * 5 : 0))}`,
    legs: legPath(cat.gait, stride),
    lid: `scaleY(${(1 - cat.blink * 0.94).toFixed(3)})`,
    muzzle: move(cat.lookX * 5, cat.lookY * 4),
    paw: `${move(cat.paw.x, cat.paw.y)} ${degrees((-lean * 180) / Math.PI)}`,
    pupil: cat.pupil,
    tail: tailPath(cat.sway, stride),
  };
};

export type CatPose = ReturnType<typeof poseCat>;
