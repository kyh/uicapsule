export type Bloom = "cosmos" | "daisy" | "poppy" | "sunflower";

export type Part = "core" | "edge" | "leaf" | "petal" | "stem";

export interface Block {
  h: number;
  part: Part;
  w: number;
  x: number;
  y: number;
}

export interface Sprite {
  blocks: Block[];
  headY: number;
  height: number;
  stemTop: number;
  width: number;
}

export interface Pixel {
  part: Part;
  reach: number;
  x: number;
  y: number;
}

export interface BloomColors {
  bud: string;
  core: string;
  petal: string;
  smallCore: string;
}

export const blooms: Bloom[] = ["sunflower", "poppy", "daisy", "cosmos"];

export const bloomColors: Record<Bloom, BloomColors> = {
  cosmos: { bud: "#C2478F", core: "#FFD700", petal: "#FF9BD2", smallCore: "#FFD700" },
  daisy: { bud: "#B9C8EA", core: "#FFD700", petal: "#FFFFFF", smallCore: "#FFD700" },
  poppy: { bud: "#B3171F", core: "#FFD700", petal: "#FF3333", smallCore: "#FFD700" },
  sunflower: { bud: "#B98A00", core: "#5C3317", petal: "#FFD700", smallCore: "#8B4513" },
};

export const nextBloom = (bloom: Bloom) =>
  blooms[(blooms.indexOf(bloom) + 1) % blooms.length] ?? "sunflower";

export const tallSprite: Sprite = {
  blocks: [
    { h: 18, part: "stem", w: 2, x: 5, y: 12 },
    { h: 2, part: "leaf", w: 2, x: 3, y: 22 },
    { h: 2, part: "leaf", w: 2, x: 1, y: 20 },
    { h: 2, part: "leaf", w: 2, x: 7, y: 18 },
    { h: 2, part: "leaf", w: 2, x: 9, y: 16 },
    { h: 4, part: "petal", w: 4, x: 4, y: 0 },
    { h: 4, part: "petal", w: 4, x: 4, y: 8 },
    { h: 4, part: "petal", w: 4, x: 0, y: 4 },
    { h: 4, part: "petal", w: 4, x: 8, y: 4 },
    { h: 2, part: "edge", w: 2, x: 2, y: 2 },
    { h: 2, part: "edge", w: 2, x: 8, y: 2 },
    { h: 2, part: "edge", w: 2, x: 2, y: 8 },
    { h: 2, part: "edge", w: 2, x: 8, y: 8 },
    { h: 4, part: "core", w: 4, x: 4, y: 4 },
  ],
  headY: 6,
  height: 30,
  stemTop: 12,
  width: 12,
};

export const smallSprite = (stem: number, leaf = false) =>
  ({
    blocks: [
      { h: stem, part: "stem", w: 2, x: 2, y: 6 },
      { h: 2, part: "petal", w: 2, x: 2, y: 0 },
      { h: 2, part: "petal", w: 2, x: 2, y: 4 },
      { h: 2, part: "petal", w: 2, x: 0, y: 2 },
      { h: 2, part: "petal", w: 2, x: 4, y: 2 },
      { h: 2, part: "core", w: 2, x: 2, y: 2 },
      ...(leaf ? [{ h: 1, part: "leaf" as const, w: 1, x: 4, y: 7 }] : []),
    ],
    headY: 3,
    height: 6 + stem,
    stemTop: 6,
    width: 6,
  }) satisfies Sprite;

export const spritePixels = (sprite: Sprite) =>
  sprite.blocks.flatMap(({ h, part, w, x, y }) =>
    Array.from({ length: w * h }, (_, index) => {
      const px = x + (index % w);
      const py = y + Math.floor(index / w);

      return {
        part,
        reach: Math.hypot(px + 0.5 - sprite.width / 2, py + 0.5 - sprite.headY),
        x: px,
        y: py,
      };
    }),
  );
