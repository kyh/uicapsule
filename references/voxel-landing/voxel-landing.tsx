"use client";

import { useEffect, useRef, useState } from "react";
import type { ComponentProps } from "react";
import { cn } from "cn";

const noop = () => null;

const FONT = new Map(
  Object.entries({
    A: [".###.", "#...#", "#####", "#...#", "#...#"],
    B: ["####.", "#...#", "####.", "#...#", "####."],
    C: [".####", "#....", "#....", "#....", ".####"],
    D: ["####.", "#...#", "#...#", "#...#", "####."],
    E: ["#####", "#....", "####.", "#....", "#####"],
    H: ["#...#", "#...#", "#####", "#...#", "#...#"],
    I: ["#####", "..#..", "..#..", "..#..", "#####"],
    K: ["#...#", "#..#.", "###..", "#..#.", "#...#"],
    L: ["#....", "#....", "#....", "#....", "#####"],
    O: [".###.", "#...#", "#...#", "#...#", ".###."],
    P: ["####.", "#...#", "####.", "#....", "#...."],
    R: ["####.", "#...#", "####.", "#..#.", "#...#"],
    S: [".####", "#....", ".###.", "....#", "####."],
    T: ["#####", "..#..", "..#..", "..#..", "..#.."],
    U: ["#...#", "#...#", "#...#", "#...#", ".###."],
    V: ["#...#", "#...#", "#...#", ".#.#.", "..#.."],
    X: ["#...#", ".#.#.", "..#..", ".#.#.", "#...#"],
  }),
);

/** Four accent colors: station markers, gates, signs, walkers, trucks and balloons. */
export type VoxelPalette = readonly [string, string, string, string];

export const DEFAULT_ACCENTS = ["#e23d2e", "#f0b429", "#3fa945", "#3186d4"] as const;

const accentAt = (palette: VoxelPalette, i: number) => palette[i % palette.length] ?? palette[0];

const SECTION_GAP = 60;

const SECTIONS = [
  { accent: 0, word: "VOXEL" },
  { accent: 1, word: "BUILD" },
  { accent: 2, word: "STACK" },
  { accent: 3, word: "SHIP" },
  { accent: 0, word: "START" },
] as const;

const WORLD_LEN = SECTION_GAP * (SECTIONS.length - 1);

const TILE = 13;
const HALF = TILE * 0.5;
const GRASS = ["#2c7a33", "#3fa945", "#57b85e"] as const;
const grassAt = (i: number) => GRASS[i % GRASS.length] ?? GRASS[0];

const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43_758.5453;

  return s - Math.floor(s);
};

const shadeCache = new Map<string, string>();

const shade = (hex: string, factor: number) => {
  const key = `${hex}:${factor}`;
  const cached = shadeCache.get(key);

  if (cached !== undefined && cached !== "") {
    return cached;
  }

  const r = Math.round(Number.parseInt(hex.slice(1, 3), 16) * factor);
  const g = Math.round(Number.parseInt(hex.slice(3, 5), 16) * factor);
  const b = Math.round(Number.parseInt(hex.slice(5, 7), 16) * factor);
  const out = `rgb(${r},${g},${b})`;
  shadeCache.set(key, out);

  return out;
};

type Kind = "static" | "sign" | "road";

interface Voxel {
  x: number;
  y: number;
  z: number;
  size: number;
  h: number;
  color: string;
  alpha: number;
  kind: Kind;
  section: number;
  seed: number;
}

const vox = (partial: Partial<Voxel> & Pick<Voxel, "x" | "y" | "z" | "color">) =>
  ({
    alpha: 1,
    h: 1,
    kind: "static",
    section: -1,
    seed: 0,
    size: 1,
    ...partial,
  }) satisfies Voxel;

const buildSign = (out: Voxel[], word: string, cz: number, section: number) => {
  const cols = word.length * 6 - 1;
  const half = Math.floor(cols / 2) + 2;

  for (let x = -half; x <= half; x += 1) {
    out.push(vox({ color: "#33363b", x, y: 1, z: cz }), vox({ color: "#33363b", x, y: 9, z: cz }));
  }

  for (let y = 2; y <= 8; y += 1) {
    out.push(
      vox({ color: "#33363b", x: -half, y, z: cz }),
      vox({ color: "#33363b", x: half, y, z: cz }),
    );
  }

  for (const [li, ch] of Array.from(word, (char, index) => [index, char] as const)) {
    const glyph = FONT.get(ch) ?? [];

    for (const [gy, row] of glyph.entries()) {
      for (const [gx, cell] of Array.from(row, (char, index) => [index, char] as const)) {
        if (cell !== "#") {
          continue;
        }

        const x = li * 6 + gx - cols / 2;
        out.push(
          vox({ color: "#62666c", kind: "sign", section, seed: out.length, x, y: 7 - gy, z: cz }),
        );
      }
    }
  }
};

const buildFlatWord = (out: Voxel[], word: string, cx: number, cz: number, accent: string) => {
  const cols = word.length * 6 - 1;

  for (const [li, ch] of Array.from(word, (char, index) => [index, char] as const)) {
    const glyph = FONT.get(ch) ?? [];

    for (const [gz, row] of glyph.entries()) {
      for (const [gx, cell] of Array.from(row, (char, index) => [index, char] as const)) {
        if (cell !== "#") {
          continue;
        }

        const seed = out.length;
        out.push(
          vox({
            color: hash(seed * 3.7) < 0.09 ? accent : "#8b9096",
            h: 0.35,
            seed,
            x: cx + li * 6 + gx - cols / 2,
            y: 0,
            z: cz + gz,
          }),
        );
      }
    }
  }
};

const roadX = (z: number) => Math.sin(z * 0.16) * 4 + 4;

const buildGate = (out: Voxel[], z: number, color: string) => {
  const cx = Math.round(roadX(z));

  for (let y = 0; y < 4; y += 1) {
    out.push(vox({ color, x: cx - 4, y, z }), vox({ color, x: cx + 4, y, z }));
  }

  for (let x = cx - 5; x <= cx + 5; x += 1) {
    out.push(vox({ color, x, y: 4, z }));
  }

  out.push(vox({ color: "#33363b", size: 0.5, x: cx, y: 5, z }));
};

const FOUNTAIN = { x: -9, z: 30 };

const buildFountain = (out: Voxel[]) => {
  for (let dx = -4; dx <= 4; dx += 1) {
    for (let dz = -4; dz <= 4; dz += 1) {
      const r = Math.hypot(dx, dz);

      if (r > 4.2) {
        continue;
      }

      const seed = out.length;

      if (r > 3.1) {
        out.push(
          vox({ color: "#c9ced3", h: 0.3, seed, x: FOUNTAIN.x + dx, y: 0, z: FOUNTAIN.z + dz }),
        );
      } else {
        out.push(
          vox({
            color: hash(seed * 2.1) < 0.15 ? "#4a9de0" : "#3186d4",
            h: 0.18,
            seed,
            x: FOUNTAIN.x + dx,
            y: 0,
            z: FOUNTAIN.z + dz,
          }),
        );
      }
    }
  }

  out.push(vox({ color: "#9aa0a6", size: 0.7, x: FOUNTAIN.x, y: 0, z: FOUNTAIN.z }));
};

const buildTree = (out: Voxel[], x: number, z: number, seed: number) => {
  out.push(
    vox({ color: "#7a5a3a", size: 0.5, x, y: 0, z }),
    vox({ color: "#7a5a3a", size: 0.5, x, y: 1, z }),
  );

  const canopy: [number, number, number][] = [
    [0, 2, 0],
    [1, 2, 0],
    [-1, 2, 0],
    [0, 2, 1],
    [0, 2, -1],
    [0, 3, 0],
  ];

  for (const [i, [dx, dy, dz]] of canopy.entries()) {
    out.push(vox({ color: grassAt(i + seed), x: x + dx, y: dy, z: z + dz }));
  }
};

const buildWorld = (palette: VoxelPalette) => {
  const out: Voxel[] = [];

  buildSign(out, "VOXEL", -8, 0);
  buildSign(out, "START", WORLD_LEN - 8, 4);

  buildFountain(out);
  buildGate(out, 45, palette[0]);
  buildGate(out, 150, palette[1]);
  buildGate(out, 212, palette[2]);

  buildFlatWord(out, "BUILD", -10, SECTION_GAP + 9, palette[1]);
  buildFlatWord(out, "STACK", -10, SECTION_GAP * 2 + 9, palette[2]);
  buildFlatWord(out, "SHIP", -10, SECTION_GAP * 3 + 9, palette[3]);

  buildTree(out, 13, SECTION_GAP - 12, 0);
  buildTree(out, 15, SECTION_GAP - 2, 1);
  buildTree(out, 12, SECTION_GAP + 9, 2);
  buildTree(out, 16, SECTION_GAP + 16, 0);
  buildTree(out, -16, SECTION_GAP + 2, 1);

  for (let i = 0; i < 12; i += 1) {
    const tz = SECTION_GAP * 2 + Math.floor((hash(i * 7.9) - 0.5) * 30);
    const tx = 10 + Math.floor(hash(i * 3.3) * 8);
    const height = 2 + Math.floor(hash(i * 5.1) * 5);

    for (let y = 0; y < height - 1; y += 1) {
      out.push(vox({ color: y % 2 === 0 ? "#5a5f66" : "#6b7076", x: tx, y, z: tz }));
    }

    out.push(vox({ color: accentAt(palette, i), x: tx, y: height - 1, z: tz }));
  }

  for (let dz = -8; dz <= 8; dz += 1) {
    for (let dx = -5; dx <= 5; dx += 1) {
      if ((dz / 8) ** 2 + (dx / 5) ** 2 > 1) {
        continue;
      }

      const seed = out.length;
      out.push(
        vox({
          color: hash(seed * 2.1) < 0.15 ? "#4a9de0" : "#3186d4",
          h: 0.18,
          seed,
          x: 12 + dx,
          y: 0,
          z: SECTION_GAP * 3 + dz,
        }),
      );
    }
  }

  for (let z = -14; z <= WORLD_LEN + 14; z += 1) {
    if (hash(z * 9.7) < 0.3) {
      continue;
    }

    const x = Math.round(roadX(z));
    out.push(vox({ color: "#4a9de0", h: 0.12, kind: "road", seed: z, size: 0.6, x, y: 0, z }));
  }

  for (let i = 0; i < 14; i += 1) {
    const pz = Math.floor(hash(i * 13.7) * (WORLD_LEN + 20)) - 10;
    const px = Math.round(Math.sin(pz * 0.16) * 4) + 4 + (hash(i * 3.9) < 0.5 ? 3 : -3);
    out.push(
      vox({ color: "#7d838a", h: 3, size: 0.22, x: px, y: 0, z: pz }),
      vox({ color: accentAt(palette, i), size: 0.5, x: px, y: 3, z: pz }),
    );
  }

  for (let i = 0; i < 260; i += 1) {
    const fz = Math.floor(hash(i * 17.3) * (WORLD_LEN + 36)) - 18;
    const fx = Math.floor((hash(i * 23.1) - 0.5) * 34);
    const roll = hash(i * 5.9);

    if (roll < 0.72) {
      out.push(vox({ color: grassAt(i), h: 0.5, size: 0.4, x: fx, y: 0, z: fz }));
    } else {
      out.push(
        vox({ color: "#3fa945", h: 1, size: 0.16, x: fx, y: 0, z: fz }),
        vox({ color: accentAt(palette, i), size: 0.34, x: fx, y: 1, z: fz }),
      );
    }
  }

  return out;
};

interface Walker {
  home: [number, number];
  radius: number;
  body: string;
  id: number;
}

const buildWalkers = (palette: VoxelPalette) => {
  const walkers: Walker[] = [];

  const add = (hx: number, hz: number, radius: number) => {
    walkers.push({
      body: accentAt(palette, walkers.length),
      home: [hx, hz],
      id: walkers.length,
      radius,
    });
  };

  for (let i = 0; i < 5; i += 1) {
    add(4 + i * 2, Math.floor(hash(i * 3.1) * 24) - 12, 5);
  }

  add(2, SECTION_GAP - 8, 6);
  add(16, SECTION_GAP + 6, 6);
  add(3, SECTION_GAP * 2 + 4, 6);
  add(17, SECTION_GAP * 2 - 10, 5);
  add(2, SECTION_GAP * 3 - 6, 5);
  add(16, SECTION_GAP * 3 + 8, 5);

  for (let i = 0; i < 9; i += 1) {
    add(2 + Math.floor(hash(i * 4.3) * 10), WORLD_LEN + Math.floor(hash(i * 7.7) * 22) - 11, 4);
  }

  return walkers;
};

const walkerPos = (w: Walker, t: number) => {
  const epoch = Math.floor(t / 2.6 + hash(w.id * 31.7));
  const frac = (t / 2.6 + hash(w.id * 31.7)) % 1;

  const wp = (k: number) =>
    [
      w.home[0] + (hash(w.id * 91.3 + k * 17.1) - 0.5) * 2 * w.radius,
      w.home[1] + (hash(w.id * 47.9 + k * 29.3) - 0.5) * 2 * w.radius,
    ] satisfies [number, number];

  const [ax, az] = wp(epoch);
  const [bx, bz] = wp(epoch + 1);
  const ease = frac < 0.7 ? frac / 0.7 : 1;
  const x = Math.round((ax + (bx - ax) * ease) * 2) / 2;
  const z = Math.round((az + (bz - az) * ease) * 2) / 2;

  return [x, z, frac < 0.7] satisfies [number, number, boolean];
};

const GROUND = "matrix(1, 0.5, -1, 0.5, 0, 0)";
const GROUND_CROSS = "matrix(1, -0.5, 1, 0.5, 0, 0)";

interface Label {
  x: number;
  z: number;
  matrix: string;
  lines: [string, string];
  size: string;
}

const heroLabel = (brand: string, tagline: string) =>
  ({
    lines: [brand, tagline],
    matrix: GROUND_CROSS,
    size: "text-xl",
    x: 14,
    z: 4,
  }) satisfies Label;

const STATION_LABELS: Label[] = [
  {
    lines: ["01. Build", "Plant the grove"],
    matrix: GROUND,
    size: "text-sm",
    x: 2,
    z: SECTION_GAP + 16,
  },
  {
    lines: ["02. Stack", "Raise the skyline"],
    matrix: GROUND,
    size: "text-sm",
    x: 2,
    z: SECTION_GAP * 2 + 16,
  },
  {
    lines: ["03. Ship", "Cross the pond"],
    matrix: GROUND,
    size: "text-sm",
    x: 2,
    z: SECTION_GAP * 3 + 16,
  },
  {
    lines: ["04. Start", "Join the world"],
    matrix: GROUND,
    size: "text-sm",
    x: 10,
    z: WORLD_LEN + 4,
  },
];

interface VoxelLandingProps {
  /** Pan through the stations on a loop; paused for 4s after a wheel or drag. */
  autoTour?: boolean;
  /** Multiplier on the auto tour's pace. */
  tourSpeed?: number;
  /** Camera zoom; 1 draws a 13px tile. */
  zoom?: number;
  accents?: VoxelPalette;
  brand?: string;
  tagline?: string;
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

const TOUR: [number, number][] = [
  [0, 0],
  [2.8, 0],
  [4.6, 0.25],
  [5.6, 0.25],
  [7.4, 0.5],
  [8.4, 0.5],
  [10.2, 0.75],
  [11.2, 0.75],
  [13, 1],
  [17.5, 1],
  [19.5, 0],
  [21, 0],
];

const [TOUR_LENGTH] = TOUR.at(-1) ?? [1];

const tourScroll = (t: number) => {
  const cycle = t % TOUR_LENGTH;
  let [t0, s0] = TOUR[0] ?? [0, 0];

  for (const [t1, s1] of TOUR) {
    if (cycle <= t1) {
      const span = t1 - t0;
      const p = span > 0 ? (cycle - t0) / span : 1;

      return s0 + (s1 - s0) * easeInOut(p);
    }

    [t0, s0] = [t1, s1];
  }

  return 0;
};

const VY = TILE * 1.05;

interface Drawable {
  depth: number;
  sx: number;
  sy: number;
  size: number;
  h: number;
  color: string;
  alpha: number;
}

type Push = (
  x: number,
  y: number,
  z: number,
  size: number,
  h: number,
  color: string,
  alpha: number,
) => void;

const pushWorld = (
  push: Push,
  world: Voxel[],
  palette: VoxelPalette,
  now: number,
  atFinale: boolean,
) => {
  const pulsePhase = Math.floor(now * 2.5);
  const finaleRate = atFinale ? 0.34 : 0.16;

  for (const v of world) {
    let { color, alpha } = v;

    if (v.kind === "sign") {
      const rate = v.section === 4 ? finaleRate : 0.16;

      if (hash(v.seed * 13.7 + pulsePhase * 3.3) < rate) {
        color = accentAt(palette, Math.floor(hash(v.seed + pulsePhase) * 4));
      }
    } else if (v.kind === "road") {
      alpha = 0.35 + 0.65 * hash(v.seed * 7.1 + Math.floor(now * 3.2));
    }

    push(v.x, v.y, v.z, v.size, v.h, color, alpha);
  }
};

const pushWalkers = (push: Push, walkers: Walker[], now: number, tick: number) => {
  for (const w of walkers) {
    const [wx, wz, walking] = walkerPos(w, now);
    const step = walking && (tick + w.id) % 2 === 0;
    const bob = step ? 0.12 : 0;
    push(wx, 0, wz, 0.42, step ? 0.85 : 1, "#23304a", 1);
    push(wx, 1 + bob, wz, 0.62, 1, w.body, 1);
    push(wx, 2 + bob, wz, 0.5, 0.9, "#dcc9a0", 1);
  }
};

const pushSky = (push: Push, palette: VoxelPalette, now: number, tick: number) => {
  for (let i = 0; i < 5; i += 1) {
    const bz = 20 + hash(i * 19.3) * (WORLD_LEN - 20);
    const bx = ((now * 2.4 + hash(i * 7.7) * 40) % 44) - 22;
    const flap = (tick + i) % 2 === 0 ? 0.5 : -0.5;
    push(bx, 6, bz, 0.42, 0.5, "#e8ecef", 1);
    push(bx + flap, 6.2, bz, 0.3, 0.35, "#c9ced3", 1);
  }

  const cloudSpan = WORLD_LEN + 60;

  for (let i = 0; i < 7; i += 1) {
    const cz =
      ((((hash(i * 11.1) * cloudSpan - now * 0.5) % cloudSpan) + cloudSpan) % cloudSpan) - 20;

    const cx = (hash(i * 5.3) - 0.5) * 26;
    const qz = Math.round(cz * 4) / 4;

    for (let p = 0; p < 4; p += 1) {
      push(cx + (p > 1 ? 0.8 : 0), 12 + (p % 2) * 0.3, qz + p - 1.5, 0.8, 0.7, "#e8ecef", 0.92);
    }
  }

  for (let i = 0; i < 2; i += 1) {
    const bx = ((now * 1.1 + hash(i * 23.9) * 84) % 84) - 42;
    const bz = 30 + hash(i * 9.7) * (WORLD_LEN - 40);
    const qx = Math.round(bx * 4) / 4;
    const lift = Math.round(Math.sin(now * 0.7 + i * 2.4) * 2) / 4;
    push(qx, 10.4 + lift, bz, 0.5, 0.5, "#7a5a3a", 1);
    push(qx, 11.4 + lift, bz, 1.1, 1.1, accentAt(palette, i * 3), 1);
  }
};

const JETS = [
  [0, 0],
  [1.2, 0],
  [-1.2, 0],
  [0, 1.2],
  [0, -1.2],
] as const;

const pushTrucks = (push: Push, palette: VoxelPalette, now: number) => {
  const truckSpan = WORLD_LEN + 40;

  for (let i = 0; i < 2; i += 1) {
    const outbound = i === 0;
    const p = (now * (2.8 + i * 0.6) + hash(i * 41.7) * truckSpan) % truckSpan;
    const tz = outbound ? p - 20 : WORLD_LEN + 20 - p;
    const qz = Math.round(tz * 4) / 4;
    const tx = Math.round(roadX(qz) * 4) / 4;
    const dir = outbound ? 1 : -1;
    push(tx, 0, qz + 0.7 * dir, 0.5, 0.7, "#e8ecef", 1);
    push(tx, 0, qz - 0.5 * dir, 0.62, 1, accentAt(palette, i * 2 + 1), 1);
  }
};

const pushGround = (push: Push, palette: VoxelPalette, now: number, tick: number) => {
  for (const [j, [jx, jz]] of JETS.entries()) {
    const jetH = 1 + Math.floor((Math.sin(now * 2.2 + j * 1.7) + 1) * 1.4);

    for (let y = 1; y <= jetH; y += 1) {
      push(FOUNTAIN.x + jx, y * 0.6, FOUNTAIN.z + jz, 0.26, 0.5, "#4a9de0", 0.9);
    }
  }

  pushTrucks(push, palette, now);

  const duckSpan = WORLD_LEN + 20;
  const duckLead = (now * 0.8 + 5) % duckSpan;

  for (let k = 0; k < 4; k += 1) {
    const dz = duckLead - k * 1.4 - 10;
    const qz = Math.round(dz * 4) / 4;
    const dx = Math.round((roadX(qz) + 1.6) * 4) / 4;
    const waddle = (tick + k) % 2 === 0 ? 0.06 : 0;
    const s = k === 0 ? 1 : 0.7;
    push(dx, waddle, qz, 0.34 * s, 0.45 * s, "#e8ecef", 1);
    push(dx, 0.45 * s + waddle, qz + 0.22, 0.18 * s, 0.3 * s, "#f0b429", 1);
  }

  const snailA = now * 0.12;
  const sx = Math.round((12 + Math.cos(snailA) * 6.5) * 4) / 4;
  const sz = Math.round((SECTION_GAP * 3 + Math.sin(snailA) * 9.5) * 4) / 4;
  push(sx, 0, sz, 0.32, 0.3, "#b98d4f", 1);
  push(sx, 0.3, sz - 0.2, 0.26, 0.4, "#f0b429", 1);
};

const paint = (ctx: CanvasRenderingContext2D, drawables: Drawable[]) => {
  for (const d of drawables) {
    const w2 = TILE * d.size;
    const h2 = HALF * d.size;
    const v2 = VY * d.h;
    ctx.globalAlpha = d.alpha;
    ctx.fillStyle = d.color;
    ctx.beginPath();
    ctx.moveTo(d.sx, d.sy - h2);
    ctx.lineTo(d.sx + w2, d.sy);
    ctx.lineTo(d.sx, d.sy + h2);
    ctx.lineTo(d.sx - w2, d.sy);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = shade(d.color, 0.62);
    ctx.beginPath();
    ctx.moveTo(d.sx - w2, d.sy);
    ctx.lineTo(d.sx, d.sy + h2);
    ctx.lineTo(d.sx, d.sy + h2 + v2);
    ctx.lineTo(d.sx - w2, d.sy + v2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = shade(d.color, 0.4);
    ctx.beginPath();
    ctx.moveTo(d.sx + w2, d.sy);
    ctx.lineTo(d.sx, d.sy + h2);
    ctx.lineTo(d.sx, d.sy + h2 + v2);
    ctx.lineTo(d.sx + w2, d.sy + v2);
    ctx.closePath();
    ctx.fill();
  }

  ctx.globalAlpha = 1;
};

export const VoxelLanding = ({
  autoTour = true,
  tourSpeed = 1,
  zoom = 1,
  accents = DEFAULT_ACCENTS,
  brand = "Voxelworks",
  tagline = "A tiny nation of cubes",
  className,
  ...props
}: VoxelLandingProps & Omit<ComponentProps<"div">, keyof VoxelLandingProps | "ref">) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const htmlRef = useRef<HTMLDivElement | null>(null);
  const liveRef = useRef({ accents, autoTour, tourSpeed, zoom });
  const [sectionIdx, setSectionIdx] = useState(0);
  const [moved, setMoved] = useState(false);

  useEffect(() => {
    liveRef.current = { accents, autoTour, tourSpeed, zoom };
  }, [accents, autoTour, tourSpeed, zoom]);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    const htmlLayer = htmlRef.current;

    if (!container || !canvas || !htmlLayer) {
      return noop;
    }

    const ctx = canvas.getContext("2d");

    if (!ctx) {
      return noop;
    }

    let palette = liveRef.current.accents;
    let world = buildWorld(palette);
    let walkers = buildWalkers(palette);
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let width = 0;
    let height = 0;
    let dpr = 1;
    let dotPattern: CanvasPattern | null = null;

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio, 2);
      width = container.clientWidth;
      height = container.clientHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;

      const tile = document.createElement("canvas");
      tile.width = 18;
      tile.height = 18;
      const tileCtx = tile.getContext("2d");

      if (tileCtx) {
        tileCtx.fillStyle = "#0f1114";
        tileCtx.fillRect(0, 0, 18, 18);
        tileCtx.fillStyle = "#1a1d21";
        tileCtx.fillRect(8, 8, 2, 2);
        dotPattern = ctx.createPattern(tile, "repeat");
      }
    };

    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(container);

    let scroll = 0;
    let target = 0;
    let lastInput = -Infinity;
    let tourClock = 0;
    let prevElapsed = 0;
    let raf = 0;
    let last = 0;
    let shownSection = 0;
    let shownMoved = false;
    const start = performance.now();

    const frame = (nowMs: number) => {
      raf = requestAnimationFrame(frame);

      if (nowMs - last < 1000 / 30) {
        return;
      }

      last = nowMs;
      const elapsed = (nowMs - start) / 1000;
      const dt = elapsed - prevElapsed;
      prevElapsed = elapsed;
      const now = reducedMotion ? 0 : elapsed;
      const live = liveRef.current;

      if (live.accents.join(",") !== palette.join(",")) {
        palette = live.accents;
        world = buildWorld(palette);
        walkers = buildWalkers(palette);
      }

      if (live.autoTour && !reducedMotion && elapsed - lastInput >= 4) {
        tourClock += dt * live.tourSpeed;
        target = tourScroll(tourClock);
      }

      scroll += (target - scroll) * 0.09;
      const viewW = width / live.zoom;
      const viewH = height / live.zoom;
      const camZ = scroll * WORLD_LEN;
      const offX = viewW / 2 + camZ * TILE;
      const offY = viewH * 0.52 - camZ * HALF;

      htmlLayer.style.transform = `scale(${live.zoom}) translate3d(${offX}px, ${offY}px, 0)`;

      ctx.setTransform(dpr * live.zoom, 0, 0, dpr * live.zoom, 0, 0);
      ctx.fillStyle = dotPattern ?? "#0f1114";
      ctx.fillRect(0, 0, viewW, viewH);

      const nearest = Math.round(scroll * (SECTIONS.length - 1));

      if (nearest !== shownSection) {
        shownSection = nearest;
        setSectionIdx(nearest);
      }

      if (!shownMoved && scroll > 0.02) {
        shownMoved = true;
        setMoved(true);
      }

      const atFinale = nearest === SECTIONS.length - 1 && Math.abs(scroll - 1) < 0.02;
      const tick = Math.floor(now / 0.16);

      const drawables: Drawable[] = [];

      const push: Push = (x, y, z, size, h, color, alpha) => {
        const sx = (x - z) * TILE + offX;
        const sy = (x + z) * HALF + offY - y * VY;

        if (sx < -70 || sx > viewW + 70 || sy < -90 || sy > viewH + 90) {
          return;
        }

        drawables.push({ alpha, color, depth: (x + z) * 1000 + y, h, size, sx, sy });
      };

      pushWorld(push, world, palette, now, atFinale);
      pushWalkers(push, walkers, now, tick);
      pushSky(push, palette, now, tick);
      pushGround(push, palette, now, tick);

      drawables.sort((a, b) => a.depth - b.depth);
      paint(ctx, drawables);
    };

    raf = requestAnimationFrame(frame);

    const nudge = (delta: number) => {
      target = clamp01(target + delta);
      lastInput = (performance.now() - start) / 1000;
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      nudge(e.deltaY * 0.0004);
    };

    container.addEventListener("wheel", onWheel, { passive: false });

    let dragY: number | null = null;

    const onPointerDown = (e: PointerEvent) => {
      dragY = e.clientY;
      container.setPointerCapture(e.pointerId);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (dragY === null) {
        return;
      }

      nudge((dragY - e.clientY) * 0.0016);
      dragY = e.clientY;
    };

    const onPointerUp = () => {
      dragY = null;
    };

    container.addEventListener("pointerdown", onPointerDown);
    container.addEventListener("pointermove", onPointerMove);
    container.addEventListener("pointerup", onPointerUp);
    container.addEventListener("pointercancel", onPointerUp);

    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      container.removeEventListener("wheel", onWheel);
      container.removeEventListener("pointerdown", onPointerDown);
      container.removeEventListener("pointermove", onPointerMove);
      container.removeEventListener("pointerup", onPointerUp);
      container.removeEventListener("pointercancel", onPointerUp);
    };
  }, []);

  const accent = accentAt(accents, SECTIONS[sectionIdx]?.accent ?? 0);
  const labels = [heroLabel(brand, tagline), ...STATION_LABELS];

  return (
    <div
      data-slot="voxel-landing"
      className={cn(
        "relative h-full w-full touch-none select-none overflow-hidden bg-[#0f1114]",
        className,
      )}
      {...props}
      ref={containerRef}
    >
      <canvas ref={canvasRef} className="absolute inset-0" />

      <div
        ref={htmlRef}
        className="pointer-events-none absolute left-0 top-0 origin-top-left will-change-transform"
      >
        {labels.map((label) => (
          <div
            key={`${label.x}:${label.z}`}
            className="absolute whitespace-nowrap"
            style={{
              transform: `translate(${(label.x - label.z) * TILE}px, ${(label.x + label.z) * HALF}px) ${label.matrix}`,
              transformOrigin: "0 0",
            }}
          >
            <div className={cn(label.size, "font-bold tracking-[0.2em] text-neutral-200")}>
              {label.lines[0]}
            </div>
            <div className="text-[10px] uppercase tracking-[0.3em] text-neutral-500">
              {label.lines[1]}
            </div>
          </div>
        ))}
      </div>

      <div className="pointer-events-none absolute inset-0 font-mono uppercase">
        <div className="absolute left-6 top-5 flex items-center gap-2 text-[11px] font-bold tracking-[0.35em] text-neutral-200">
          <span className="inline-block size-2.5" style={{ backgroundColor: accent }} />
          {brand}
        </div>
        <div className="absolute right-6 top-5 text-[10px] tracking-[0.3em] text-neutral-500">
          STN 0{sectionIdx + 1} / 0{SECTIONS.length}
        </div>

        <div className="absolute bottom-5 left-1/2 flex -translate-x-1/2 gap-2">
          {SECTIONS.map((section, i) => (
            <span
              key={section.word}
              className="size-2 border border-neutral-700 transition-colors duration-300"
              style={
                i === sectionIdx ? { backgroundColor: accent, borderColor: accent } : undefined
              }
            />
          ))}
        </div>

        <div className="absolute bottom-5 right-6 text-[10px] tracking-[0.3em] text-neutral-600">
          {SECTIONS[sectionIdx]?.word}
        </div>

        <div
          className={cn(
            "absolute bottom-16 left-6 text-[10px] tracking-[0.3em] text-neutral-500 transition-opacity duration-700",
            moved ? "opacity-0" : "opacity-100 motion-safe:animate-pulse",
          )}
        >
          Scroll ▾
        </div>
      </div>
    </div>
  );
};
