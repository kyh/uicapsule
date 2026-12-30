import { bloomColors, blooms, nextBloom, smallSprite, spritePixels, tallSprite } from "./sprites";
import type { Bloom, Pixel, Sprite } from "./sprites";

export interface GardenOptions {
  drift: number;
  growSpeed: number;
  lean: number;
  scatter: number;
  shed: number;
  still: boolean;
  wind: number;
}

export interface Ground {
  cell: number;
  cols: number;
  rows: number;
  solid: Uint8Array;
}

interface FlowerPixel extends Pixel {
  at: number;
  ox: number;
  oy: number;
  vx: number;
  vy: number;
}

interface Flower {
  alpha: number;
  bend: number;
  bendSpeed: number;
  bloom: Bloom;
  bornAt: number;
  depth: number;
  diesAt: number;
  float: number;
  home: { x: number; y: number };
  main: boolean;
  period: number;
  phase: number;
  pixels: FlowerPixel[];
  planted: boolean;
  shadow: boolean;
  sprite: Sprite;
  unit: number;
  x: number;
  y: number;
}

interface Petal {
  alpha: number;
  clear: boolean;
  color: string;
  diesAt: number;
  phase: number;
  resting: boolean;
  unit: number;
  vx: number;
  vy: number;
  x: number;
  y: number;
}

interface Scattered {
  alpha: number;
  bloom: Bloom;
  float: number;
  leaf?: boolean;
  narrowY?: number;
  period: number;
  stem: number;
  unit: number;
  x: number;
  y: number;
}

const scattered: Scattered[] = [
  { alpha: 0.9, bloom: "poppy", float: 15, period: 5, stem: 2, unit: 4, x: 0.111, y: 0.186 },
  { alpha: 0.8, bloom: "sunflower", float: 20, period: 6, stem: 2, unit: 3, x: 0.258, y: 0.107 },
  { alpha: 0.85, bloom: "poppy", float: 10, period: 4, stem: 4, unit: 4, x: 0.836, y: 0.244 },
  { alpha: 0.8, bloom: "sunflower", float: 20, period: 6, stem: 2, unit: 3.5, x: 0.09, y: 0.8 },
  {
    alpha: 0.9,
    bloom: "poppy",
    float: 15,
    leaf: true,
    period: 5,
    stem: 4,
    unit: 3.6,
    x: 0.787,
    y: 0.75,
  },
  { alpha: 0.6, bloom: "sunflower", float: 20, period: 6, stem: 2, unit: 2, x: 0.106, y: 0.418 },
  {
    alpha: 0.7,
    bloom: "poppy",
    float: 20,
    period: 6,
    stem: 2,
    narrowY: 0.69,
    unit: 2.5,
    x: 0.913,
    y: 0.622,
  },
  { alpha: 0.8, bloom: "sunflower", float: 15, period: 5, stem: 4, unit: 3, x: 0.44, y: 0.22 },
  { alpha: 0.7, bloom: "poppy", float: 20, period: 6, stem: 2, unit: 2.5, x: 0.33, y: 0.86 },
  { alpha: 0.9, bloom: "sunflower", float: 10, period: 4, stem: 4, unit: 4, x: 0.62, y: 0.82 },
  { alpha: 0.6, bloom: "poppy", float: 20, period: 6, stem: 2, unit: 2, x: 0.68, y: 0.16 },
  { alpha: 0.8, bloom: "sunflower", float: 15, period: 5, stem: 2, unit: 3, x: 0.94, y: 0.36 },
  { alpha: 0.7, bloom: "poppy", float: 20, period: 6, stem: 4, unit: 3, x: 0.2, y: 0.62 },
  { alpha: 0.9, bloom: "sunflower", float: 10, period: 4, stem: 2, unit: 3.5, x: 0.9, y: 0.84 },
];

export const maxScatter = scattered.length;

const MAX_PLANTED = 14;
const MAX_PETALS = 420;
const STEM_TIME = 0.9;
const WILT_TIME = 0.7;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

const isHead = (pixel: Pixel) => pixel.part !== "stem" && pixel.part !== "leaf";

const segmentDistance = (
  px: number,
  py: number,
  from: { x: number; y: number },
  to: { x: number; y: number },
) => {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = dx * dx + dy * dy;
  const along = length === 0 ? 0 : clamp(((px - from.x) * dx + (py - from.y) * dy) / length, 0, 1);

  return Math.hypot(px - from.x - dx * along, py - from.y - dy * along);
};

export const createGarden = (initial: GardenOptions) => {
  let options = initial;
  let now = 0;
  let width = 0;
  let height = 0;
  let ground: Ground | null = null;
  let flowers: Flower[] = [];
  let petals: Petal[] = [];
  let front: { strength: number; x: number } | null = null;
  const pointer = { inside: false, nx: 0, ny: 0, x: 0, y: 0 };

  const growTime = (seconds: number) => (options.still ? 0 : seconds / options.growSpeed);

  const schedule = (flower: Flower, start: number) => {
    const headAt = start + growTime(STEM_TIME);

    for (const pixel of flower.pixels) {
      if (pixel.part === "core") {
        pixel.at = start;
      } else if (pixel.part === "leaf") {
        const above =
          (flower.sprite.height - pixel.y) / (flower.sprite.height - flower.sprite.headY);

        pixel.at = start + growTime(STEM_TIME * above + 0.25 + Math.random() * 0.1);
      } else if (isHead(pixel)) {
        pixel.at = headAt + growTime(pixel.reach * 0.09 + Math.random() * 0.12);
      }
    }
  };

  const grow = (
    seed: Pick<Flower, "bloom" | "home" | "sprite" | "unit"> & Partial<Flower>,
    delay = 0,
  ) => {
    const flower: Flower = {
      alpha: 1,
      bend: 0,
      bendSpeed: 0,
      bornAt: options.still ? -100 : now + delay,
      depth: 0,
      diesAt: Number.POSITIVE_INFINITY,
      float: 0,
      main: false,
      period: 5,
      phase: Math.random() * Math.PI * 2,
      planted: false,
      shadow: true,
      x: 0,
      y: 0,
      ...seed,
      pixels: spritePixels(seed.sprite).map((pixel) => ({
        ...pixel,
        at: 0,
        ox: 0,
        oy: 0,
        vx: 0,
        vy: 0,
      })),
    };

    schedule(flower, flower.bornAt);
    flowers.push(flower);

    return flower;
  };

  const stemShown = (flower: Flower) => {
    const full = flower.sprite.height - flower.sprite.stemTop;
    const age = now - flower.bornAt;

    if (options.still) {
      return full;
    }

    const up = clamp(age / growTime(STEM_TIME), 0, 1);
    const left = clamp((flower.diesAt - now) / WILT_TIME, 0, 1);

    return Math.ceil(full * Math.min(1 - (1 - up) ** 2, left));
  };

  const place = (flower: Flower, pixel: FlowerPixel, shown: number) => {
    const { headY, height: tall, stemTop } = flower.sprite;
    const row = isHead(pixel) ? headY : Math.max(headY, pixel.y);
    const lift = (tall - row) / (tall - headY);
    const opening = clamp((flower.bornAt + growTime(STEM_TIME) - now) / 0.35 + 1, 0, 1);

    const tucked =
      pixel.part === "core" ? Math.round((tall - headY - (tall - stemTop)) * 0.68 * opening) : 0;

    const dropped = isHead(pixel) ? tall - stemTop - shown + tucked : 0;

    const shear =
      isHead(pixel) && pixel.part !== "core" ? ((headY - pixel.y) / headY) * flower.bend * 0.22 : 0;

    const gaze = flower.main && pixel.part === "core" && pointer.inside;

    return {
      x:
        pixel.x +
        Math.round(flower.bend * lift ** 1.7 + shear) +
        Math.round(pixel.ox + (gaze ? pointer.nx : 0)),
      y:
        pixel.y +
        dropped +
        Math.round(((flower.bend * flower.bend) / 46) * lift) +
        Math.round(pixel.oy + (gaze ? pointer.ny : 0)),
    };
  };

  const shown = (flower: Flower, pixel: FlowerPixel, stem: number) => {
    if (pixel.part === "stem") {
      return flower.sprite.height - pixel.y <= stem;
    }

    if (pixel.part === "leaf" && flower.sprite.height - pixel.y > stem) {
      return false;
    }

    return stem > 0 && now >= pixel.at;
  };

  const colorOf = (flower: Flower, pixel: FlowerPixel) => {
    const colors = bloomColors[flower.bloom];

    if (pixel.part === "stem") {
      return flower.main ? "#008000" : "#228B22";
    }

    if (pixel.part === "leaf") {
      return flower.main ? "#006400" : "#228B22";
    }

    const age = now - pixel.at;

    if (pixel.part === "core") {
      const budding = now < flower.bornAt + growTime(STEM_TIME) || age < growTime(0.12);

      if (budding) {
        return "#2E9E3A";
      }

      return flower.main ? colors.core : colors.smallCore;
    }

    if (age < growTime(0.1)) {
      return "#2E9E3A";
    }

    return age < growTime(0.22) ? colors.bud : colors.petal;
  };

  const origin = (flower: Flower) => ({
    x: flower.x - (flower.sprite.width / 2) * flower.unit,
    y: flower.y - flower.sprite.height * flower.unit,
  });

  const release = (flower: Flower, pixel: FlowerPixel, vx: number, vy: number, back: number) => {
    const at = place(flower, pixel, stemShown(flower));
    const corner = origin(flower);

    if (!options.still && petals.length < MAX_PETALS) {
      petals.push({
        alpha: flower.alpha * (pixel.part === "edge" ? 0.8 : 1),
        clear: false,
        color: colorOf(flower, pixel),
        diesAt: now + 7 + Math.random() * 4,
        phase: Math.random() * Math.PI * 2,
        resting: false,
        unit: flower.unit,
        vx,
        vy,
        x: corner.x + at.x * flower.unit,
        y: corner.y + at.y * flower.unit,
      });
    }

    pixel.ox = 0;
    pixel.oy = 0;
    pixel.vx = 0;
    pixel.vy = 0;
    pixel.at = now + growTime(back + pixel.reach * 0.13 + Math.random() * 0.3);
  };

  const settled = (flower: Flower, pixel: FlowerPixel) =>
    now >= pixel.at && now > flower.bornAt + growTime(STEM_TIME) && flower.diesAt > now;

  const burst = (flower: Flower, bloom = nextBloom(flower.bloom)) => {
    const { headY, width: wide } = flower.sprite;

    for (const pixel of flower.pixels) {
      if (isHead(pixel) && settled(flower, pixel)) {
        const angle = Math.atan2(pixel.y + 0.5 - headY, pixel.x + 0.5 - wide / 2);
        const speed = 90 + Math.random() * 170;
        release(flower, pixel, Math.cos(angle) * speed, Math.sin(angle) * speed - 140, 0.45);
      }
    }

    flower.bloom = bloom;
    flower.bendSpeed += (Math.random() < 0.5 ? -1 : 1) * 26;
  };

  const wilt = (flower: Flower) => {
    if (flower.diesAt !== Number.POSITIVE_INFINITY) {
      return;
    }

    for (const pixel of flower.pixels) {
      if (isHead(pixel) && pixel.part !== "core" && settled(flower, pixel)) {
        release(flower, pixel, (Math.random() - 0.5) * 60, -20, 99);
      }
    }

    flower.diesAt = now + (options.still ? 0 : WILT_TIME);
  };

  const hit = (x: number, y: number) =>
    flowers.find((flower) => {
      const corner = origin(flower);
      const pad = 6;

      return (
        flower.diesAt > now + WILT_TIME &&
        x > corner.x - pad &&
        x < corner.x + flower.sprite.width * flower.unit + pad &&
        y > corner.y - pad &&
        y < flower.y + pad
      );
    });

  const plant = (x: number, y: number, lifetime = Number.POSITIVE_INFINITY) => {
    const existing = flowers.filter((flower) => flower.planted && flower.diesAt > now + WILT_TIME);
    const [oldest] = existing;

    if (oldest && existing.length >= MAX_PLANTED) {
      wilt(oldest);
    }

    const unit = 3 + Math.floor(Math.random() * 3) * 0.5;
    grow({
      bloom: blooms[Math.floor(Math.random() * blooms.length)] ?? "poppy",
      diesAt: now + lifetime,
      home: { x: x / Math.max(1, width), y: y / Math.max(1, height) },
      planted: true,
      sprite: smallSprite(4 + Math.floor(Math.random() * 8), Math.random() > 0.35),
      unit,
      x,
      y,
    });
  };

  const poke = (x: number, y: number) => {
    const flower = hit(x, y);

    if (flower) {
      burst(flower);
    } else {
      plant(x, y);
    }
  };

  const syncScatter = () => {
    const wanted = new Set(scattered.slice(0, options.scatter));
    const kept = flowers.filter((flower) => flower.main || flower.planted);
    const current = flowers.filter((flower) => !flower.main && !flower.planted);

    for (const [index, flower] of current.entries()) {
      if (index >= wanted.size) {
        wilt(flower);
      }
    }

    const missing = scattered.slice(current.length, options.scatter);
    flowers = [...current, ...kept];

    const added = missing.map((item, index) => {
      const flower = grow(
        {
          alpha: item.alpha,
          bloom: item.bloom,
          depth: (current.length + index + 1) * 0.5,
          float: item.float,
          home: { x: item.x, y: width < 700 ? (item.narrowY ?? item.y) : item.y },
          period: item.period,
          phase: -(current.length + index) * 0.7,
          sprite: smallSprite(item.stem, item.leaf),
          unit: item.unit,
        },
        0.2 + index * 0.12,
      );

      return flower;
    });

    flowers = [...current, ...added, ...kept];
  };

  const setMain = (slot: { bloom: Bloom; unit: number; x: number; y: number }) => {
    const main = flowers.find((flower) => flower.main);

    if (!main) {
      grow(
        {
          bloom: slot.bloom,
          home: { x: 0, y: 0 },
          main: true,
          shadow: false,
          sprite: tallSprite,
          unit: slot.unit,
          x: slot.x,
          y: slot.y,
        },
        0.15,
      );

      return;
    }

    main.unit = slot.unit;
    main.x = slot.x;
    main.y = slot.y;
  };

  const setMainBloom = (bloom: Bloom) => {
    const main = flowers.find((flower) => flower.main);

    if (main && main.bloom !== bloom) {
      burst(main, bloom);
    }
  };

  const burstMain = () => {
    const main = flowers.find((flower) => flower.main);

    if (main) {
      burst(main);
    }
  };

  const setOptions = (next: GardenOptions) => {
    options = next;
    syncScatter();
  };

  const resize = (nextWidth: number, nextHeight: number) => {
    width = nextWidth;
    height = nextHeight;
  };

  const setGround = (next: Ground) => {
    ground = next;
  };

  const gust = (strength = 1) => {
    if (!options.still) {
      front = { strength, x: -120 };
    }
  };

  const brush = (x: number, y: number, elapsed: number, first: boolean) => {
    const from = first ? { x, y } : { x: pointer.x, y: pointer.y };
    const to = { x, y };
    pointer.x = x;
    pointer.y = y;
    pointer.inside = true;

    if (options.still) {
      return;
    }

    const seconds = Math.max(0.008, elapsed);
    const vx = clamp((to.x - from.x) / seconds, -2400, 2400);
    const vy = clamp((to.y - from.y) / seconds, -2400, 2400);
    const speed = Math.hypot(vx, vy);

    for (const flower of flowers) {
      const corner = origin(flower);
      const stem = stemShown(flower);
      const near = 12 + Math.min(16, speed * 0.01);
      let touched = false;

      for (const pixel of flower.pixels) {
        const at = place(flower, pixel, stem);
        const px = corner.x + (at.x + 0.5) * flower.unit;
        const py = corner.y + (at.y + 0.5) * flower.unit;

        if (shown(flower, pixel, stem) && segmentDistance(px, py, from, to) < near) {
          touched = true;
          const loose = pixel.part === "petal" || pixel.part === "edge";

          const tears =
            loose &&
            settled(flower, pixel) &&
            speed > 90 * flower.unit &&
            Math.random() < options.shed * clamp(speed / (300 * flower.unit), 0.25, 0.9);

          if (tears) {
            release(
              flower,
              pixel,
              vx * (0.12 + Math.random() * 0.2),
              vy * 0.16 - 60 - Math.random() * 90,
              1.1,
            );
          } else if (pixel.part !== "stem") {
            const away = Math.atan2(py - y, px - x);
            pixel.vx += Math.cos(away) * 9 + clamp(vx * 0.01, -8, 8);
            pixel.vy += Math.sin(away) * 9 + clamp(vy * 0.01, -8, 8);
          }
        }
      }

      if (touched) {
        flower.bendSpeed += clamp(vx * 0.012, -14, 14);
      }
    }

    for (const petal of petals) {
      if (speed > 120 && segmentDistance(petal.x, petal.y, from, to) < 26) {
        petal.resting = false;
        petal.vx += vx * 0.12;
        petal.vy = Math.min(petal.vy, vy * 0.1 - 70 - Math.random() * 60);
      }
    }
  };

  const leave = () => {
    pointer.inside = false;
  };

  const isSolid = (x: number, y: number) => {
    if (!ground) {
      return false;
    }

    const col = Math.floor(x / ground.cell);
    const row = Math.floor(y / ground.cell);

    if (col < 0 || row < 0 || col >= ground.cols || row >= ground.rows) {
      return false;
    }

    return ground.solid[row * ground.cols + col] === 1;
  };

  const stepFlower = (flower: Flower, dt: number) => {
    const { sprite, unit } = flower;
    const tall = (sprite.height - sprite.headY) / 24;
    const headX = flower.x;
    const headY = flower.y - (sprite.height - sprite.headY) * unit;

    const breeze =
      (Math.sin(now * 0.9 + flower.phase + flower.x * 0.004) +
        Math.sin(now * 2.3 + flower.x * 0.006) * 0.4) *
      options.wind *
      0.95;

    const away = pointer.inside ? Math.hypot(pointer.x - headX, pointer.y - headY) : 9999;
    const reach = flower.main ? 1 : Math.exp(-away / 240);

    const lean = pointer.inside
      ? clamp((pointer.x - headX) / 260, -1, 1) * options.lean * reach
      : 0;

    const target = (breeze + lean) * tall;
    flower.bendSpeed += ((target - flower.bend) * 62 - flower.bendSpeed * 4.6) * dt;
    flower.bend = clamp(flower.bend + flower.bendSpeed * dt, -11 * tall, 11 * tall);
    const rise = flower.main || flower.planted;

    if (!rise) {
      const float = Math.sin((now / flower.period) * Math.PI * 2 + flower.phase);
      const along = pointer.inside ? options.drift * flower.depth : 0;

      const goal = {
        x: flower.home.x * width + ((width / 2 - pointer.x) / 50) * along,
        y:
          flower.home.y * height -
          (0.5 - 0.5 * float) * flower.float * options.drift +
          ((height / 2 - pointer.y) / 50) * along,
      };

      const ceiling = width < 700 ? 84 + flower.sprite.height * unit : 0;
      goal.y = Math.max(goal.y, ceiling);
      const ease = flower.x === 0 ? 1 : 1 - Math.exp(-dt * 5);
      flower.x += (goal.x - flower.x) * ease;
      flower.y += (goal.y - flower.y) * ease;
    } else if (flower.planted) {
      flower.x = flower.home.x * width;
      flower.y = flower.home.y * height;
    }

    for (const pixel of flower.pixels) {
      pixel.vx += (-pixel.ox * 150 - pixel.vx * 11) * dt;
      pixel.vy += (-pixel.oy * 150 - pixel.vy * 11) * dt;
      pixel.ox = clamp(pixel.ox + pixel.vx * dt * 6, -3, 3);
      pixel.oy = clamp(pixel.oy + pixel.vy * dt * 6, -3, 3);
    }
  };

  const settle = (petal: Petal) => {
    petal.resting = true;
    petal.vx = 0;
    petal.vy = 0;
  };

  const stepPetal = (petal: Petal, dt: number, piled: Set<string>) => {
    if (petal.resting) {
      return;
    }

    petal.vx += (options.wind * 14 - petal.vx * 1.5) * dt;
    petal.vx += Math.cos(petal.phase + now * 5) * 190 * dt;
    petal.vy += (430 - petal.vy * 2.3) * dt;
    const { unit, x: before } = petal;
    petal.x += petal.vx * dt;
    petal.y += petal.vy * dt;

    if (!petal.clear) {
      petal.clear = !isSolid(petal.x + unit / 2, petal.y + unit / 2) && petal.vy > 0;
    } else if (isSolid(petal.x + unit / 2, petal.y + unit / 2)) {
      petal.x = before;
      petal.vx *= -0.3;
    }

    const taken = (x: number, y: number) =>
      piled.has(`${Math.round(x / unit)}:${Math.round(y / unit)}`) ||
      isSolid(x + unit / 2, y + unit / 2);

    if (petal.vy <= 0) {
      return;
    }

    const below = petal.y + unit;

    if (below >= height) {
      petal.y = height - unit;
      settle(petal);

      return;
    }

    if (!petal.clear || !taken(petal.x, below)) {
      return;
    }

    const side = [-unit, unit].find(
      (shift) => !taken(petal.x + shift, petal.y) && !taken(petal.x + shift, below),
    );

    if (side === undefined) {
      settle(petal);
    } else {
      petal.x += side;
      petal.vx = 0;
      petal.vy = Math.min(petal.vy, 90);
    }
  };

  const stepFront = (dt: number) => {
    if (!front) {
      return;
    }

    const before = front.x;
    front.x += 950 * dt;
    const { strength, x } = front;

    for (const flower of flowers) {
      if (flower.x > before && flower.x <= x) {
        const tall = (flower.sprite.height - flower.sprite.headY) / 24;
        flower.bendSpeed += 64 * strength * tall;

        for (const pixel of flower.pixels) {
          const loose = pixel.part === "petal" || pixel.part === "edge";
          const chance = options.shed * strength * (flower.main ? 0.62 : 0.3);

          if (loose && settled(flower, pixel) && Math.random() < chance) {
            release(
              flower,
              pixel,
              190 + Math.random() * 330 * strength,
              -40 - Math.random() * 150,
              1.2,
            );
          }
        }
      }
    }

    for (const petal of petals) {
      if (petal.resting && petal.x > before && petal.x <= x) {
        petal.resting = false;
        petal.vx = (160 + Math.random() * 280) * strength;
        petal.vy = -60 - Math.random() * 130;
      }
    }

    if (x > width + 200) {
      front = null;
    }
  };

  const step = (dt: number) => {
    now += dt;

    if (options.still) {
      petals = [];

      for (const flower of flowers) {
        const fixed = flower.main;
        flower.x = fixed ? flower.x : flower.home.x * width;
        flower.y = fixed ? flower.y : flower.home.y * height;
        flower.bend = 0;
      }
    } else {
      const reachX = pointer.x - (flowers.find((flower) => flower.main)?.x ?? 0);
      const main = flowers.find((flower) => flower.main);
      const reachY = main ? pointer.y - (main.y - 24 * main.unit) : 0;
      const ease = 1 - Math.exp(-dt * 9);
      pointer.nx += (clamp(reachX / 90, -1, 1) - pointer.nx) * ease;
      pointer.ny += (clamp(reachY / 90, -1, 1) - pointer.ny) * ease;
      stepFront(dt);

      for (const flower of flowers) {
        stepFlower(flower, dt);

        if (
          flower.planted &&
          now + WILT_TIME >= flower.diesAt &&
          now + WILT_TIME - dt < flower.diesAt
        ) {
          for (const pixel of flower.pixels) {
            if (isHead(pixel) && now >= pixel.at) {
              release(flower, pixel, (Math.random() - 0.5) * 80, -30, 99);
            }
          }
        }
      }

      const piled = new Set(
        petals
          .filter((petal) => petal.resting)
          .map(
            (petal) => `${Math.round(petal.x / petal.unit)}:${Math.round(petal.y / petal.unit)}`,
          ),
      );

      for (const petal of petals) {
        stepPetal(petal, dt, piled);
      }
    }

    petals = petals.filter((petal) => petal.diesAt > now && petal.x < width + 60 && petal.x > -60);
    flowers = flowers.filter((flower) => flower.diesAt > now);
  };

  const draw = (context: CanvasRenderingContext2D, scale: number) => {
    context.clearRect(0, 0, Math.ceil(width * scale), Math.ceil(height * scale));

    const cell = (left: number, top: number, unit: number, col: number, row: number) => {
      const x = Math.round((left + col * unit) * scale);
      const y = Math.round((top + row * unit) * scale);
      const right = Math.round((left + (col + 1) * unit) * scale);
      const bottom = Math.round((top + (row + 1) * unit) * scale);
      context.fillRect(x, y, right - x, bottom - y);
    };

    for (const flower of flowers) {
      const { unit } = flower;
      const corner = origin(flower);
      const stem = stemShown(flower);

      const visible = flower.pixels
        .filter((pixel) => shown(flower, pixel, stem))
        .map((pixel) => ({ at: place(flower, pixel, stem), pixel }));

      if (flower.shadow) {
        context.globalAlpha = 0.07;
        context.fillStyle = "#000";

        for (const { at } of visible) {
          cell(corner.x, corner.y + unit * 1.5, unit, at.x, at.y);
        }
      }

      if (flower.main && visible.some(({ pixel }) => pixel.part === "petal")) {
        context.globalAlpha = 1;
        context.fillStyle = bloomColors[flower.bloom].bud;

        for (const { pixel } of visible.filter((item) => item.pixel.part === "core")) {
          const at = place(flower, { ...pixel, ox: 0, oy: 0, part: "edge" }, stem);
          cell(corner.x, corner.y, unit, at.x, at.y);
        }
      }

      for (const { at, pixel } of visible) {
        context.globalAlpha = flower.alpha * (pixel.part === "edge" ? 0.8 : 1);
        context.fillStyle = colorOf(flower, pixel);
        cell(corner.x, corner.y, unit, at.x, at.y);
      }
    }

    for (const petal of petals) {
      const left = petal.diesAt - now;

      if (left > 0.9 || Math.floor(left * 10) % 2 === 0) {
        context.globalAlpha = petal.alpha;
        context.fillStyle = petal.color;
        const { unit } = petal;
        cell(0, 0, unit, Math.round(petal.x / unit), Math.round(petal.y / unit));
      }
    }

    context.globalAlpha = 1;
  };

  const regrow = () => {
    petals = [];
    front = null;

    for (const flower of flowers) {
      flower.bornAt = now + (flower.main ? 0.1 : 0.2 + Math.random() * 0.9);
      schedule(flower, flower.bornAt);
    }
  };

  return {
    brush,
    burstMain,
    draw,
    gust,
    leave,
    plant,
    poke,
    regrow,
    resize,
    setGround,
    setMain,
    setMainBloom,
    setOptions,
    step,
  };
};

export type Garden = ReturnType<typeof createGarden>;
