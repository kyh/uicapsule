export interface Blot {
  /** Centre and radii in label units, on a 380 by 600 sheet. */
  x: number;
  y: number;
  rx: number;
  ry: number;
  /** How far the top is drawn into a point, 0 to 1. */
  tip: number;
  color: string;
  /** Pigment strength, 0 to 1. */
  strength: number;
}

export interface Origin {
  id: string;
  name: string;
  /** Name in Hindi, set as the title. */
  title: string;
  batch: string;
  /** English value, then Hindi. */
  process: readonly [string, string];
  roast: readonly [string, string];
  notes: readonly [string, string];
  /** Title ink, lighter to darker. */
  ink: readonly [string, string];
  /** Rubber stamp colour. */
  stamp: string;
  blots: readonly Blot[];
  /** Stem, vein and two outline strokes; every origin needs the same path commands. */
  strokes: readonly [string, string, string, string];
}

export const ORIGINS: readonly Origin[] = [
  {
    batch: "042",
    blots: [
      { color: "#ecd798", rx: 152, ry: 152, strength: 0.32, tip: 0, x: 190, y: 300 },
      { color: "#8c9bd6", rx: 127, ry: 167, strength: 0.32, tip: 0.1, x: 190, y: 243 },
      { color: "#5c70c4", rx: 89, ry: 127, strength: 0.26, tip: 0.55, x: 190, y: 262 },
      { color: "#d07d93", rx: 21, ry: 18, strength: 0.48, tip: 0, x: 152, y: 208 },
      { color: "#d07d93", rx: 13, ry: 12, strength: 0.42, tip: 0, x: 229, y: 259 },
    ],
    id: "araku",
    ink: ["#4557a1", "#1a237e"],
    name: "Araku Valley",
    notes: ["Jasmine", "Citrus"],
    process: ["Washed", "धुला हुआ"],
    roast: ["Light", "हल्का"],
    stamp: "#a84a64",
    strokes: [
      "M190,470 C181,440 199,416 190,388",
      "M190,388 C165,338 152,300 190,135",
      "M101,236 C88,206 105,166 190,135",
      "M279,236 C292,206 275,166 190,135",
    ],
    title: "अराकू वैली",
  },
  {
    batch: "117",
    blots: [
      { color: "#e3b98a", rx: 150, ry: 128, strength: 0.4, tip: 0, x: 176, y: 318 },
      { color: "#cf8796", rx: 118, ry: 150, strength: 0.4, tip: 0, x: 214, y: 250 },
      { color: "#a23f58", rx: 84, ry: 96, strength: 0.23, tip: 0.2, x: 178, y: 262 },
      { color: "#5a4a86", rx: 26, ry: 22, strength: 0.42, tip: 0, x: 262, y: 196 },
      { color: "#7c2f45", rx: 15, ry: 14, strength: 0.55, tip: 0, x: 122, y: 338 },
    ],
    id: "coorg",
    ink: ["#8a1f42", "#4f0d26"],
    name: "Coorg",
    notes: ["Fig", "Cocoa"],
    process: ["Natural", "प्राकृतिक"],
    roast: ["Medium", "मध्यम"],
    stamp: "#5b4c92",
    strokes: [
      "M190,470 C206,436 172,404 184,358",
      "M184,358 C206,300 204,240 176,166",
      "M94,262 C92,200 130,168 176,166",
      "M262,262 C264,206 228,168 176,166",
    ],
    title: "कूर्ग",
  },
  {
    batch: "208",
    blots: [
      { color: "#b9c08a", rx: 140, ry: 158, strength: 0.4, tip: 0.2, x: 204, y: 288 },
      { color: "#ecc060", rx: 150, ry: 112, strength: 0.42, tip: 0, x: 182, y: 268 },
      { color: "#dc9138", rx: 96, ry: 86, strength: 0.27, tip: 0.3, x: 206, y: 246 },
      { color: "#b9583f", rx: 17, ry: 20, strength: 0.55, tip: 0.4, x: 108, y: 226 },
      { color: "#6f7f45", rx: 20, ry: 16, strength: 0.42, tip: 0, x: 270, y: 350 },
    ],
    id: "chikmagalur",
    ink: ["#8c4710", "#552504"],
    name: "Chikmagalur",
    notes: ["Orange", "Jaggery"],
    process: ["Honey", "शहद"],
    roast: ["Medium", "मध्यम"],
    stamp: "#6c7a3f",
    strokes: [
      "M190,470 C174,434 200,404 206,354",
      "M206,354 C220,290 226,230 206,158",
      "M110,250 C112,214 152,176 206,158",
      "M302,250 C300,214 262,176 206,158",
    ],
    title: "चिकमगलूर",
  },
  {
    batch: "311",
    blots: [
      { color: "#c3bfae", rx: 132, ry: 166, strength: 0.46, tip: 0, x: 186, y: 296 },
      { color: "#7fb0ad", rx: 142, ry: 124, strength: 0.42, tip: 0, x: 202, y: 238 },
      { color: "#2f7477", rx: 72, ry: 134, strength: 0.21, tip: 0.7, x: 176, y: 258 },
      { color: "#d9a441", rx: 18, ry: 18, strength: 0.6, tip: 0, x: 252, y: 178 },
      { color: "#2f5f77", rx: 13, ry: 11, strength: 0.5, tip: 0, x: 128, y: 358 },
    ],
    id: "malabar",
    ink: ["#165a61", "#07303a"],
    name: "Malabar Coast",
    notes: ["Cedar", "Clove"],
    process: ["Monsooned", "मानसूनी"],
    roast: ["Dark", "गहरा"],
    stamp: "#94650f",
    strokes: [
      "M190,470 C200,444 168,424 176,392",
      "M176,392 C190,330 162,240 176,124",
      "M104,268 C98,210 126,150 176,124",
      "M248,268 C254,210 226,150 176,124",
    ],
    title: "मालाबार",
  },
];
