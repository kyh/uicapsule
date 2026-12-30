export interface Point {
  x: number;
  y: number;
}

export interface GooItem {
  id: string;
  value: number;
  color: string;
}

export interface GooMaterial {
  stretch: number;
  pull: number;
  swell: number;
  drift: number;
}

export type Rgb = [number, number, number];

interface Blob extends Point {
  id: string;
  color: string;
  rgb: Rgb;
  share: number;
  area: number;
  areaSpeed: number;
  scale: number;
  scaleSpeed: number;
  radius: number;
  vx: number;
  vy: number;
  smearX: number;
  smearY: number;
  phase: number;
}

interface Bond {
  stuck: boolean;
  waist: number;
}

export interface Strand {
  from: number;
  to: number;
  start: Point;
  end: Point;
  width: number;
  waist: number;
}

interface Grip {
  id: string;
  offset: Point;
  target: Point;
}

export const MAX_BLOBS = 10;
export const MAX_STRANDS = 8;

const STEP = 1 / 120;
const BASE_RADIUS = 0.63;
const FULL_ASPECT = 1.28;
const GOLDEN_ANGLE = 2.399;
const FLATTEN = 1.7;
const TORN = -1.2;
const EDGE = 0.11;

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);
const smoothstep = (value: number) => value * value * (3 - 2 * value);

const channel = (hex: string, index: number) => {
  const digits = hex.replace("#", "");
  const size = digits.length < 6 ? 1 : 2;
  const part = digits.slice(index * size, (index + 1) * size);

  return (Number.parseInt(size === 1 ? part + part : part, 16) || 0) / 255;
};

const toRgb = (hex: string) => [channel(hex, 0), channel(hex, 1), channel(hex, 2)] satisfies Rgb;

const pairKey = (a: Blob, b: Blob) => (a.id < b.id ? `${a.id}|${b.id}` : `${b.id}|${a.id}`);

const spawn = (item: GooItem, index: number) =>
  ({
    area: 0,
    areaSpeed: 0,
    color: item.color,
    id: item.id,
    phase: index * GOLDEN_ANGLE,
    radius: 0,
    rgb: toRgb(item.color),
    scale: 1,
    scaleSpeed: 0,
    share: 0,
    smearX: 0,
    smearY: 0,
    vx: 0,
    vy: 0,
    x: Math.cos(index * GOLDEN_ANGLE) * 0.2,
    y: Math.sin(index * GOLDEN_ANGLE) * 0.2,
  }) satisfies Blob;

export const createGooSimulation = () => {
  let blobs: Blob[] = [];
  let strands: Strand[] = [];
  let aspect = FULL_ASPECT;
  let time = 0;
  let spare = 0;
  let energy = 1;
  let active: string | null = null;
  let grip: Grip | null = null;
  const bonds = new Map<string, Bond>();

  const find = (id: string | null) => blobs.find((blob) => blob.id === id);

  const pour = (items: GooItem[]) => {
    const total = items.reduce((sum, item) => sum + Math.max(item.value, 0), 0) || 1;
    const leaving = blobs.filter((blob) => !items.some((item) => item.id === blob.id));

    for (const blob of leaving) {
      blob.share = 0;
    }

    const staying = items.slice(0, MAX_BLOBS).map((item, index) => {
      const blob = find(item.id) ?? spawn(item, index);
      blob.share = Math.max(item.value, 0) / total;

      if (blob.color !== item.color) {
        blob.color = item.color;
        blob.rgb = toRgb(item.color);
      }

      return blob;
    });

    blobs = [...staying, ...leaving].slice(0, MAX_BLOBS);
  };

  const separate = (blob: Blob, material: GooMaterial) => {
    const rest = blobs.filter((other) => other !== blob);
    const mass = rest.reduce((sum, other) => sum + other.radius ** 2, 0);

    if (mass === 0) {
      return null;
    }

    const centerX = rest.reduce((sum, other) => sum + other.x * other.radius ** 2, 0) / mass;
    const centerY = rest.reduce((sum, other) => sum + other.y * other.radius ** 2, 0) / mass;
    const side = blob.x >= centerX ? 1 : -1;
    const lean = clamp((blob.y - centerY) * 0.9, -0.32, 0.32);

    const reach = (toward: number) =>
      Math.max(...rest.map((other) => (other.x - centerX) * toward * side + other.radius));

    const back = reach(-1);
    const wide = blob.radius * 2 + material.pull + reach(1) + back;
    const half = Math.min(wide / 2, aspect - EDGE);

    return {
      others: { x: -side * (half - back), y: -lean * 0.4 },
      own: { x: side * (half - blob.radius), y: lean },
    };
  };

  const destination = (
    blob: Blob,
    index: number,
    material: GooMaterial,
    split: ReturnType<typeof separate>,
  ) => {
    const reach = 0.1 * Math.min(material.drift, 1.5);
    const angle = blob.phase + time * 0.5;

    const home = {
      x: Math.cos(angle + index) * reach,
      y: Math.sin(angle * 0.8 + index) * reach,
    };

    if (split === null) {
      const sway = grip === null ? 0 : grip.target.x * -0.3;

      return { x: home.x + sway, y: home.y };
    }

    const place = blob.id === active ? split.own : split.others;

    return { x: place.x + home.x * 0.35, y: place.y + home.y * 0.35 };
  };

  const attend = (a: Blob, b: Blob, material: GooMaterial, held: string | null) => {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const distance = Math.max(Math.hypot(dx, dy), 0.0001);
    const nx = dx / distance;
    const ny = dy / distance;
    const gap = distance - a.radius - b.radius;

    const limit =
      held === null ? Math.min(material.stretch, material.pull * 0.6) : material.stretch;

    const key = pairKey(a, b);
    const bond = bonds.get(key) ?? { stuck: false, waist: TORN };
    bonds.set(key, bond);

    if (gap < 0.03) {
      bond.stuck = true;
    } else if (gap > limit) {
      bond.stuck = false;
    }

    if (bond.stuck) {
      const strain = clamp(gap / Math.max(limit, 0.01), 0, 1);
      bond.waist = 1 - 0.86 * Math.sqrt(strain);
    } else {
      bond.waist = Math.max(TORN, bond.waist - (6 + (1 - bond.waist) * 5) * STEP);
    }

    let force = gap < 0 ? gap * 190 : 0;

    if (gap > 0 && bond.stuck) {
      force = Math.min(gap, 0.5) * (held === null ? 8 : 15);
    }

    const heft = (blob: Blob) => (blob.id === held ? 0.25 : 1);
    a.vx += nx * force * heft(a) * STEP;
    a.vy += ny * force * heft(a) * STEP;
    b.vx -= nx * force * heft(b) * STEP;
    b.vy -= ny * force * heft(b) * STEP;
  };

  const resize = (blob: Blob, material: GooMaterial, calm: boolean) => {
    const fit = Math.min(1, aspect / FULL_ASPECT);
    let scale = 1;

    if (active !== null && grip === null) {
      scale = blob.id === active ? 1 + material.swell : 1 - material.swell * 0.3;
    }

    if (calm) {
      blob.area = blob.share;
      blob.scale = scale;
    } else {
      blob.areaSpeed += ((blob.share - blob.area) * 70 - blob.areaSpeed * 11) * STEP;
      blob.area = Math.max(blob.area + blob.areaSpeed * STEP, 0);
      blob.scaleSpeed += ((scale - blob.scale) * 130 - blob.scaleSpeed * 11) * STEP;
      blob.scale += blob.scaleSpeed * STEP;
    }

    blob.radius = Math.sqrt(blob.area) * BASE_RADIUS * fit * blob.scale;
  };

  const step = (material: GooMaterial, calm: boolean) => {
    const held = grip?.id ?? null;
    const lead = grip === null ? find(active) : undefined;
    const split = lead ? separate(lead, material) : null;
    time += calm ? 0 : STEP * material.drift;
    energy = 0;

    for (const [index, blob] of blobs.entries()) {
      resize(blob, material, calm);
      const gripped = blob.id === held;

      const target =
        grip !== null && gripped ? grip.target : destination(blob, index, material, split);

      const stiffness = gripped ? 170 : 52;
      const friction = calm ? 15 : 8;
      const damping = gripped ? 21 : friction;
      blob.vx += ((target.x - blob.x) * stiffness - blob.vx * damping) * STEP;
      blob.vy +=
        ((target.y - blob.y) * stiffness * (gripped ? 1 : FLATTEN) - blob.vy * damping) * STEP;
    }

    for (const [index, blob] of blobs.entries()) {
      for (const other of blobs.slice(index + 1)) {
        attend(blob, other, material, held);
      }
    }

    for (const blob of blobs) {
      const limitX = Math.max(aspect - blob.radius - EDGE, 0);
      const limitY = Math.max(1 - blob.radius - EDGE, 0);
      const nextX = blob.x + blob.vx * STEP;
      const nextY = blob.y + blob.vy * STEP;
      blob.x = clamp(nextX, -limitX, limitX);
      blob.y = clamp(nextY, -limitY, limitY);
      blob.vx = blob.x === nextX ? blob.vx : blob.vx * -0.3;
      blob.vy = blob.y === nextY ? blob.vy : blob.vy * -0.3;
      const speed = Math.hypot(blob.vx, blob.vy);
      const smear = calm || speed < 0.0001 ? 0 : Math.min(speed * 0.09, 0.24) / speed;
      blob.smearX += (blob.vx * smear - blob.smearX) * 0.1;
      blob.smearY += (blob.vy * smear - blob.smearY) * 0.1;
      energy += speed + Math.abs(blob.areaSpeed) + Math.abs(blob.share - blob.area);
    }

    blobs = blobs.filter((blob) => blob.share > 0 || blob.area > 0.0004);
  };

  const braid = () => {
    strands = [];

    for (const [from, a] of blobs.entries()) {
      for (const [offset, b] of blobs.slice(from + 1).entries()) {
        const bond = bonds.get(pairKey(a, b));
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const distance = Math.max(Math.hypot(dx, dy), 0.0001);
        const gap = distance - a.radius - b.radius;

        if (bond && gap > 0 && bond.waist > TORN) {
          const fade = clamp((bond.waist - TORN) / -TORN, 0, 1);
          const near = (a.radius * 0.55) / distance;
          const far = (b.radius * 0.55) / distance;
          const girth = Math.min(a.radius, b.radius) * 0.55;
          strands.push({
            end: { x: b.x - dx * far, y: b.y - dy * far },
            from,
            start: { x: a.x + dx * near, y: a.y + dy * near },
            to: from + offset + 1,
            waist: bond.waist,
            width: girth * fade * fade * smoothstep(clamp(gap / 0.12, 0, 1)),
          });
        }
      }
    }

    strands = strands.slice(0, MAX_STRANDS);
  };

  return {
    pour,

    frameTo(nextAspect: number) {
      aspect = nextAspect;
    },

    advance(seconds: number, material: GooMaterial, calm: boolean) {
      spare = Math.min(spare + seconds, 0.1);

      while (spare >= STEP) {
        spare -= STEP;
        step(material, calm);
      }

      braid();
    },

    read() {
      return { blobs, energy, strands };
    },

    hit(point: Point) {
      let nearest: Blob | null = null;
      let best = 0.04;

      for (const blob of blobs) {
        const distance = Math.hypot(point.x - blob.x, point.y - blob.y) - blob.radius;

        if (distance < best) {
          best = distance;
          nearest = blob;
        }
      }

      return nearest === null ? null : nearest.id;
    },

    locate(id: string) {
      const blob = find(id);

      return blob ? { x: blob.x, y: blob.y } : null;
    },

    isolate(id: string | null) {
      active = id;
    },

    grab(id: string, point: Point) {
      const blob = find(id);

      if (blob) {
        grip = {
          id,
          offset: { x: blob.x - point.x, y: blob.y - point.y },
          target: { x: blob.x, y: blob.y },
        };
      }
    },

    drag(point: Point) {
      if (grip !== null) {
        grip.target = { x: point.x + grip.offset.x, y: point.y + grip.offset.y };
      }
    },

    release() {
      grip = null;
    },
  };
};

export type GooReading = ReturnType<ReturnType<typeof createGooSimulation>["read"]>;
