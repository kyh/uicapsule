export const PAGE_ROWS = 70;
export const FLAME_ROW = 10;
export const MARGIN = 5;
export const FLAME_CELLS = 7;

const TOP = FLAME_ROW + 7;
export const WICK_ROW = TOP - 4;
const NAME_ROW = TOP + 22;

const TIERS = [
  { from: 4, pattern: ["WWMM", "vvVV"], to: 5 },
  { from: 6, pattern: ["0000OOOO", "0000OOOO", "::::::::........", "::::::::........"], to: 17 },
  { from: 18, pattern: ["+", "-"], to: 19 },
  { from: 20, pattern: ["D", "D", "X", "X"], to: 31 },
  { from: 32, pattern: ["/", "\\"], to: 33 },
  {
    from: 34,
    pattern: [
      "@@@@@@@@========",
      "@@@@@@@@========",
      "========@@@@@@@@",
      "========@@@@@@@@",
      "#",
      "#",
    ],
    to: 45,
  },
];

const GLYPHS = new Map([
  ["A", "0e 11 11 1f 11 11 11"],
  ["B", "1e 11 11 1e 11 11 1e"],
  ["C", "0e 11 10 10 10 11 0e"],
  ["D", "1e 11 11 11 11 11 1e"],
  ["E", "1f 10 10 1e 10 10 1f"],
  ["F", "1f 10 10 1e 10 10 10"],
  ["G", "0e 11 10 17 11 11 0e"],
  ["H", "11 11 11 1f 11 11 11"],
  ["I", "1f 04 04 04 04 04 1f"],
  ["J", "07 02 02 02 02 12 0c"],
  ["K", "11 12 14 18 14 12 11"],
  ["L", "10 10 10 10 10 10 1f"],
  ["M", "11 1b 1f 15 15 11 11"],
  ["N", "11 19 19 15 13 13 11"],
  ["O", "0e 11 11 11 11 11 0e"],
  ["P", "1e 11 11 1e 10 10 10"],
  ["Q", "0e 11 11 11 15 12 0d"],
  ["R", "1e 11 11 1e 14 12 11"],
  ["S", "0f 10 10 0e 01 01 1e"],
  ["T", "1f 04 04 04 04 04 04"],
  ["U", "11 11 11 11 11 11 0e"],
  ["V", "11 11 11 11 11 0a 04"],
  ["W", "11 11 11 15 15 1b 11"],
  ["X", "11 11 0a 04 0a 11 11"],
  ["Y", "11 11 0a 04 04 04 04"],
  ["Z", "1f 01 02 04 08 10 1f"],
  ["0", "0e 11 13 15 19 11 0e"],
  ["1", "04 0c 04 04 04 04 0e"],
  ["2", "0e 11 01 02 04 08 1f"],
  ["3", "1e 01 01 0e 01 01 1e"],
  ["4", "02 06 0a 12 1f 02 02"],
  ["5", "1f 10 1e 01 01 11 0e"],
  ["6", "0e 10 10 1e 11 11 0e"],
  ["7", "1f 01 02 04 08 08 08"],
  ["8", "0e 11 11 0e 11 11 0e"],
  ["9", "0e 11 11 0f 01 01 0e"],
  ["&", "0c 12 14 08 15 12 0d"],
  ["!", "04 04 04 04 04 00 04"],
  ["-", "00 00 00 1f 00 00 00"],
  ["'", "04 04 08 00 00 00 00"],
  [".", "00 00 00 00 00 0c 0c"],
  [" ", "00 00 00 00 00 00 00"],
]);

export interface CakeOptions {
  candles: number;
  message: string;
  name: string;
  width: number;
}

export interface CakeArt {
  candles: number[];
  columns: number;
  extents: ([number, number] | null)[];
  rows: string[];
  spacing: number;
}

export const plain = (text: string) =>
  text
    .normalize("NFD")
    .replaceAll(/\p{Mark}/gu, "")
    .toUpperCase();

const letters = (name: string) =>
  plain(name)
    .trim()
    .split("")
    .flatMap((letter) => {
      const bits = GLYPHS.get(letter);

      return bits === undefined ? [] : [bits.split(" ").map((row) => Number.parseInt(row, 16))];
    });

const candleSpread = (count: number, width: number) => {
  const gap = count > 3 ? 0.88 / (count - 1) : 0.3;

  return {
    columns: Array.from(
      { length: count },
      (_, index) => MARGIN + Math.floor(width * (0.5 + (index - (count - 1) / 2) * gap) + 0.001),
    ),
    spacing: Math.floor(width * gap),
  };
};

export const buildCake = ({ candles, message, name, width }: CakeOptions) => {
  const columns = width + MARGIN * 2;
  const grid = Array.from({ length: PAGE_ROWS }, () => Array.from({ length: columns }, () => " "));

  const write = (row: number, column: number, text: string) => {
    const line = grid[row];

    if (!line) {
      return;
    }

    for (const [index, character] of text.split("").entries()) {
      if (column + index >= 0 && column + index < columns) {
        line[column + index] = character;
      }
    }
  };

  write(TOP + 46, 1, `[${"=".repeat(width + 6)}]`);
  write(TOP + 47, 2, `\\${"_".repeat(width + 4)}/`);
  write(TOP + 48, 3, ".".repeat(width + 2));

  for (const { from, pattern, to } of TIERS) {
    for (let row = from; row <= to; row += 1) {
      const unit = pattern[(row - from) % pattern.length] ?? " ";
      write(TOP + row, MARGIN, unit.repeat(Math.ceil(width / unit.length)).slice(0, width));
    }
  }

  const glyphs = letters(name);
  const pixel = glyphs.length * 12 + 4 <= width ? 2 : 1;
  const advance = pixel * 6;
  const fitting = glyphs.slice(0, Math.floor((width - 4) / advance));
  const start = MARGIN + Math.floor((width - fitting.length * advance + pixel) / 2);

  if (fitting.length > 0) {
    for (let row = -1; row <= 7; row += 1) {
      write(NAME_ROW + row, start - 2, " ".repeat(fitting.length * advance - pixel + 4));
    }
  }

  for (const [index, glyph] of fitting.entries()) {
    for (const [row, bits] of glyph.entries()) {
      for (let bit = 0; bit < 5; bit += 1) {
        if (Math.floor(bits / 2 ** (4 - bit)) % 2 === 1) {
          write(NAME_ROW + row, start + index * advance + bit * pixel, "#".repeat(pixel));
        }
      }
    }
  }

  const spread = candleSpread(candles, width);

  for (const column of spread.columns) {
    write(WICK_ROW, column, "|");
    write(TOP + 3, column - 2, "[===]");

    for (let row = TOP - 3; row < TOP + 3; row += 1) {
      write(row, column - 1, "|:|");
    }
  }

  const caption = plain(message)
    .trim()
    .slice(0, columns - 2);

  write(TOP + 50, Math.floor((columns - caption.length) / 2), caption);

  const rows = grid.map((line) => line.join(""));

  const art: CakeArt = {
    candles: spread.columns,
    columns,
    extents: rows.map((row, index) => {
      if (index >= FLAME_ROW && index < WICK_ROW) {
        return [(spread.columns.at(0) ?? 1) - 1, (spread.columns.at(-1) ?? 1) + 1];
      }

      const first = row.search(/\S/u);

      return first === -1 ? null : [first, row.trimEnd().length - 1];
    }),
    rows,
    spacing: spread.spacing,
  };

  return art;
};
