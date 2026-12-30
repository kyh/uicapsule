export type SignKind = "Icon" | "Index" | "Symbol";

export interface KilnWork {
  client: string;
  id: string;
  kind: SignKind;
  /** SVG path on a 100 unit grid, filled even-odd. */
  mark: string;
  year: number;
}

export interface KilnReading {
  body: string;
  kind: SignKind;
  /** The work this card throws on the fire. */
  workId: string;
}

export interface KilnContent {
  method: string;
  readings: readonly KilnReading[];
  reference: string;
  studioMark: string;
  works: readonly KilnWork[];
  year: number;
}

const ferry =
  "M8 58 H92 A42 34 0 0 1 8 58 Z M46 50 V6 A44 44 0 0 0 12 50 Z M54 50 V20 A32 30 0 0 1 84 50 Z";

const moth =
  "M46 46 V84 A40 40 0 0 1 6 44 V10 A40 36 0 0 1 46 46 Z M54 46 V84 A40 40 0 0 0 94 44 V10 A40 36 0 0 0 54 46 Z M27 34 A8 8 0 1 0 27 50 A8 8 0 1 0 27 34 Z M73 34 A8 8 0 1 0 73 50 A8 8 0 1 0 73 34 Z";

const cairn =
  "M36 8 H64 A13 13 0 0 1 64 34 H36 A13 13 0 0 1 36 8 Z M26 39 H72 A13 13 0 0 1 72 65 H26 A13 13 0 0 1 26 39 Z M20 70 H82 A13 13 0 0 1 82 96 H20 A13 13 0 0 1 20 70 Z";

const wave =
  "M50 4 A46 46 0 1 1 50 96 A46 46 0 1 1 50 4 Z M50 16 A34 34 0 1 0 50 84 A34 34 0 1 0 50 16 Z M50 28 A22 22 0 1 1 50 72 A22 22 0 1 1 50 28 Z M50 40 A10 10 0 1 0 50 60 A10 10 0 1 0 50 40 Z";

const orrery =
  "M50 4 A46 46 0 1 1 50 96 A46 46 0 1 1 50 4 Z M62 16 A34 34 0 1 0 62 84 A34 34 0 1 0 62 16 Z M62 34 A16 16 0 1 1 62 66 A16 16 0 1 1 62 34 Z";

const quarter =
  "M6 46 V6 A40 40 0 0 1 46 46 Z M54 6 H94 A40 40 0 0 1 54 46 Z M94 54 V94 A40 40 0 0 1 54 54 Z M46 94 H6 A40 40 0 0 1 46 54 Z";

export const kilnContent: KilnContent = {
  method:
    "A brand is not a logo; it is a sign that survives the fire. We put every mark through the kiln and keep only what can still be read in the ashes.",
  readings: [
    {
      body: "The signifier that physically resembles the signified. Form, topology, visual mimicry.",
      kind: "Icon",
      workId: "halden-ferry",
    },
    {
      body: "The signifier inherently connected to the signified. Evidence, trace, implication of action.",
      kind: "Index",
      workId: "cairn-survey",
    },
    {
      body: "The signifier related to the signified by convention alone. Cultivated meaning, learned association.",
      kind: "Symbol",
      workId: "orrery-mutual",
    },
  ],
  reference: "KM-0427",
  studioMark:
    "M50 4 A46 46 0 1 0 96 50 V4 Z M50 26 C66 42 72 50 72 60 A22 22 0 0 1 28 60 C28 50 34 42 50 26 Z",
  works: [
    { client: "Halden Ferry", id: "halden-ferry", kind: "Icon", mark: ferry, year: 2026 },
    { client: "Cairn Survey", id: "cairn-survey", kind: "Index", mark: cairn, year: 2026 },
    { client: "Orrery Mutual", id: "orrery-mutual", kind: "Symbol", mark: orrery, year: 2025 },
    { client: "Moth & Lantern", id: "moth-lantern", kind: "Icon", mark: moth, year: 2025 },
    { client: "Ninth Wave Baths", id: "ninth-wave", kind: "Index", mark: wave, year: 2024 },
    { client: "Quarter House", id: "quarter-house", kind: "Symbol", mark: quarter, year: 2023 },
  ],
  year: 2026,
};
