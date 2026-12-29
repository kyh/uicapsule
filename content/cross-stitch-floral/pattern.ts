export interface Point {
  x: number;
  y: number;
}

export interface Thread {
  /** Skein number printed in the legend. */
  code: string;
  /** Plain colour name, read out by assistive tech. */
  name: string;
  /** Six-digit hex. */
  color: string;
}

export interface Motif {
  id: string;
  name: string;
  /** One string per row, one character per stitch: a key of `threads`, or `.` for bare cloth. */
  chart: readonly string[];
}

export interface Legend {
  id: string;
  name: string;
  threads: readonly string[];
}

/** Where everything sits, in stitches from the top left. */
export interface Layout {
  columns: number;
  rows: number;
  motifs: Readonly<Record<string, Point>>;
  legends: Readonly<Record<string, Point>>;
  /** Where the needle is parked between motifs. */
  needle: Point;
}

export interface Pattern {
  threads: Readonly<Record<string, Thread>>;
  motifs: readonly Motif[];
  legends: readonly Legend[];
  /** The layout whose proportions are closest to the box is used. */
  layouts: readonly Layout[];
}

export const FLORAL_PATTERN: Pattern = {
  layouts: [
    {
      columns: 100,
      legends: { fern: { x: 33, y: 57 }, rose: { x: 39, y: 6 }, vine: { x: 72, y: 5 } },
      motifs: {
        acorn: { x: 41, y: 26 },
        bee: { x: 8, y: 57 },
        mushroom: { x: 65, y: 53 },
        rose: { x: 9, y: 16 },
        vine: { x: 58, y: 11 },
      },
      needle: { x: 47, y: 43 },
      rows: 72,
    },
    {
      columns: 48,
      legends: { fern: { x: 4, y: 87 }, rose: { x: 30, y: 39 }, vine: { x: 5, y: 7 } },
      motifs: {
        acorn: { x: 35, y: 57 },
        bee: { x: 5, y: 77 },
        mushroom: { x: 19, y: 86 },
        rose: { x: 5, y: 36 },
        vine: { x: 14, y: 8 },
      },
      needle: { x: 31, y: 70 },
      rows: 104,
    },
  ],
  legends: [
    { id: "rose", name: "Rose threads", threads: ["a", "b", "c", "d"] },
    { id: "vine", name: "Blackberry branch threads", threads: ["h", "g", "f", "e", "j", "k"] },
    { id: "fern", name: "Mushroom threads", threads: ["m", "n", "w"] },
  ],
  motifs: [
    {
      chart: [
        ".......aa..aaaa.......",
        "......abbaaaaaaaa.....",
        ".....aabbbbbbbbbaa....",
        "....aabbbbbbbbbbbaa...",
        "...aabbddaaccccbbbaa..",
        "...abbbddcccccccbbaa..",
        ".aabbccccddddaccccbbaa",
        ".aabbccccdddddaccccbba",
        ".aaccccaadddddddcccbba",
        "abbccccaabbbbdddcccbba",
        "abbbaaadddabbbaccccbba",
        "abbbbadddddabbaccccbaa",
        "aaabbcccccddddccccbbaa",
        "..aabbcccccdddcbbbbba.",
        "...bbbcccccccccbbbaa..",
        "....aabbbbccccaaaaa...",
        "....aaabbbbbbbaaa.....",
        ".......aaaabbbb.......",
        ".......gg..aaaagg.....",
        "...ffggee..gg..gg.....",
        "..ggfee..fff.ffeff....",
        "....fee..fff.ffefggff.",
        "..........fee.ff.eeg..",
        "..........fee.ff......",
        "............eeff......",
        "............ee........",
        ".............e........",
        ".............e........",
        ".............e........",
        ".............e........",
        ".............e........",
        ".............e........",
        ".............e........",
        ".............e........",
        ".............e........",
        ".............e........",
      ],
      id: "rose",
      name: "rose",
    },
    {
      chart: [
        "....g.....mnnnnm.....g...",
        "..gff....mnnmmonm....eeg.",
        ".gf..g...monnnnmm...g..eg",
        ".ff.ff..nnnnonnnnn..ee.ee",
        "..gf..g.....wwv....g..eg.",
        "..ff.ff.....wwv....ee.ee.",
        "...gf..g....wwv...g..eg..",
        "...ff.ff....wwv...ee.ee..",
        "....gf..g...wwv..g..eg...",
        "...eee...eewwww.eeeee....",
        "eeeeeeeeeeeeeeeeeeeeeeeee",
      ],
      id: "mushroom",
      name: "mushroom",
    },
    {
      chart: [
        ".........................hh...",
        "........................fff...",
        "....................hh..fff...",
        "..................fff....ffe..",
        "..................fff...ee..j.",
        "................hh.ff.ee....kj",
        "..............fff....e...hh.kk",
        "..............fff....e..fff.n.",
        "...............ff...ej..fff...",
        "..................eeekjff.....",
        "..........hh....ee.hhkk.......",
        "........fff...ee..fffn........",
        "........fff..e..j.fff.........",
        ".........ff..e..kjf...........",
        "......hh....e...kk............",
        "....fff...eeehh.n.............",
        "....fff.ej..fff...............",
        ".....ffe.kj.fff...............",
        ".....e...kkff.................",
        ".....e...n....................",
        "....e..hh.....................",
        "....e.fff.....................",
        "..eee.fff.....................",
        "ee...ff.......................",
      ],
      id: "vine",
      name: "blackberry branch",
    },
    {
      chart: ["..www.ww.", "..woowow.", "...wwww..", ".jjnjjnj.", "jjknjknjn", ".kknkknk."],
      id: "bee",
      name: "bee",
    },
    {
      chart: ["..n..", ".nnn.", "nnnnn", "mmjmm", ".mmm.", "..m.."],
      id: "acorn",
      name: "acorn",
    },
  ],
  threads: {
    a: { code: "3713", color: "#dca0a4", name: "Blush" },
    b: { code: "347", color: "#ba686e", name: "Rosewood" },
    c: { code: "815", color: "#8c4349", name: "Garnet" },
    d: { code: "814", color: "#5a2a2e", name: "Deep garnet" },
    e: { code: "319", color: "#2e3e2c", name: "Pine" },
    f: { code: "501", color: "#4e684a", name: "Fern" },
    g: { code: "502", color: "#759a6f", name: "Sage" },
    h: { code: "503", color: "#a3c59d", name: "Mint" },
    j: { code: "3829", color: "#c8a561", name: "Honey" },
    k: { code: "3828", color: "#9a773d", name: "Hazel" },
    m: { code: "434", color: "#755943", name: "Chestnut" },
    n: { code: "801", color: "#4a3525", name: "Bark" },
    o: { code: "3865", color: "#fbf8f2", name: "Winter white" },
    v: { code: "644", color: "#c4b8a9", name: "Mushroom shade" },
    w: { code: "822", color: "#dcd2c6", name: "Oat" },
  },
};

/** `rows` lays a row of half stitches, then crosses them on the way back; `each` finishes every cross in turn. */
export type StitchMethod = "rows" | "each";

export interface Stitch {
  column: number;
  row: number;
  thread: string;
  /** Position of the half stitch and of the cross in the order the motif is sewn. */
  order: [half: number, cross: number];
}

export interface StitchPlan {
  columns: number;
  rows: number;
  stitches: Stitch[];
  /** Every leg in sewing order. */
  legs: { stitch: Stitch; leg: 0 | 1 }[];
}

const runsOf = (chart: readonly string[], key: string) => {
  const runs: Stitch[][] = [];

  for (const [row, line] of chart.entries()) {
    let run: Stitch[] = [];

    for (const [column, thread] of line.split("").entries()) {
      if (thread === key) {
        if (run.length === 0) {
          runs.push(run);
        }

        run.push({ column, order: [0, 0], row, thread });
      } else {
        run = [];
      }
    }
  }

  return runs;
};

export const planStitches = (
  chart: readonly string[],
  threads: Pattern["threads"],
  method: StitchMethod,
) => {
  const counts = new Map<string, number>();

  for (const thread of chart.join("").split("")) {
    if (threads[thread]) {
      counts.set(thread, (counts.get(thread) ?? 0) + 1);
    }
  }

  const plan: StitchPlan = {
    columns: Math.max(0, ...chart.map((line) => line.length)),
    legs: [],
    rows: chart.length,
    stitches: [],
  };

  const sew = (stitch: Stitch, leg: 0 | 1) => {
    stitch.order[leg] = plan.legs.length;
    plan.legs.push({ leg, stitch });
  };

  const colours = [...counts.entries()].toSorted((a, b) => b[1] - a[1]);

  for (const [key] of colours) {
    for (const run of runsOf(chart, key)) {
      plan.stitches.push(...run);

      if (method === "each") {
        for (const stitch of run) {
          sew(stitch, 0);
          sew(stitch, 1);
        }
      } else {
        for (const stitch of run) {
          sew(stitch, 0);
        }

        for (const stitch of run.toReversed()) {
          sew(stitch, 1);
        }
      }
    }
  }

  return plan;
};

export const countStitches = (pattern: Pattern) => {
  const counts = new Map<string, number>();

  for (const motif of pattern.motifs) {
    for (const thread of motif.chart.join("")) {
      counts.set(thread, (counts.get(thread) ?? 0) + 1);
    }
  }

  return counts;
};

/** The layout whose proportions sit closest to a box. */
export const fitLayout = (layouts: readonly Layout[], width: number, height: number) => {
  const target = Math.log(width / height);
  const distance = (layout: Layout) => Math.abs(Math.log(layout.columns / layout.rows) - target);

  return layouts.toSorted((a, b) => distance(a) - distance(b))[0];
};
