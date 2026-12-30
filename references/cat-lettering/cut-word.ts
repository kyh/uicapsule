import { bandExtents, createRandom, cutNicks, readOutline, roughen, toPath } from "./cut-paper";
import { CAP_HEIGHT, glyphPath, spellable } from "./glyphs";

const MARGIN = { bottom: 46, side: 58, top: 186 };
const ROW_GAP = 104;
const SPACE_WIDTH = 74;
const MAX_TUCK = 34;
const MIN_WIDTH = 460;

export interface CutLetter {
  char: string;
  cx: number;
  id: string;
  index: number;
  nicks: string[];
  outline: string;
  row: number;
  shade: string | undefined;
  tilt: number;
  top: number;
  width: number;
}

export interface CutRow {
  left: number;
  right: number;
  top: number;
}

export interface CutOptions {
  gap: number;
  lineLength: number;
  nickSize: number;
  nicks: number;
  roughness: number;
  seed: number;
  text: string;
  wobble: number;
}

const breakLines = (text: string, limit: number) => {
  const lines: string[] = [];

  for (const word of text.split(/\s+|(?<=-)/u).filter(Boolean)) {
    const pieces = word.match(new RegExp(`.{1,${String(limit)}}`, "gu")) ?? [];

    for (const piece of pieces) {
      const line = lines.at(-1);

      if (line !== undefined && piece === pieces[0] && line.length + piece.length < limit) {
        lines[lines.length - 1] = `${line} ${piece}`;
      } else {
        lines.push(piece);
      }
    }
  }

  return lines;
};

const cutLetter = (
  char: string,
  seed: number,
  { nickSize, nicks, roughness, wobble }: CutOptions,
) => {
  const random = createRandom(seed);
  const source = readOutline(glyphPath(char) ?? "");
  const outline = roughen(source, roughness, seed);
  const isSmall = char === "." || char === "'" || char === "-";

  return {
    drop: (random() - 0.5) * 16 * wobble,
    extents: bandExtents(source, CAP_HEIGHT),
    nicks: cutNicks(outline, isSmall ? 0 : nicks, nickSize, roughness, seed + 7),
    outline,
    shade:
      random() > 0.66 && !isSmall ? cutNicks(outline, 1, 1.7, roughness, seed + 31)[0] : undefined,
    tilt: (random() - 0.5) * 7 * wobble,
    width: Math.max(...source.flatMap((contour) => contour.map(({ x }) => x))),
  };
};

type Draft = ReturnType<typeof cutLetter> & { char: string; x: number };

const tuck = (previous: Draft, next: ReturnType<typeof cutLetter>) => {
  const gaps = previous.extents.flatMap((band, index) => {
    const facing = next.extents[index];

    return band && facing ? [previous.width - band.right + facing.left] : [];
  });

  return gaps.length > 0 ? Math.min(MAX_TUCK, ...gaps) : 0;
};

const cutLine = (line: string, row: number, options: CutOptions) => {
  const letters: Draft[] = [];
  let pen = 0;

  for (const { 0: char, index: column } of line.matchAll(/./gu)) {
    if (char === " ") {
      pen += SPACE_WIDTH;
    } else {
      const letter = cutLetter(char, options.seed * 101 + row * 37 + column * 13 + 5, options);
      const previous = line[column - 1] === " " ? undefined : letters.at(-1);

      pen += previous ? options.gap - tuck(previous, letter) : 0;
      letters.push({ ...letter, char, x: pen });
      pen += letter.width;
    }
  }

  return { letters, width: pen };
};

export const cutWord = (options: CutOptions) => {
  const lines = breakLines(spellable(options.text), options.lineLength).map((line, row) =>
    cutLine(line, row, options),
  );

  const width = Math.max(MIN_WIDTH, ...lines.map((line) => line.width)) + MARGIN.side * 2;
  const rowCount = Math.max(1, lines.length);
  const topOf = (row: number) => MARGIN.top + row * (CAP_HEIGHT + ROW_GAP);
  let index = -1;

  const letters = lines.flatMap((line, row) =>
    line.letters.map(({ char, drop, nicks, outline, shade, tilt, width: letterWidth, x }) => {
      const half = letterWidth / 2;

      index += 1;

      return {
        char,
        cx: (width - line.width) / 2 + x + half,
        id: `${String(row)}-${String(index)}-${char}`,
        index,
        nicks,
        outline: toPath(outline),
        row,
        shade,
        tilt,
        top: topOf(row) + drop,
        width: letterWidth,
      } satisfies CutLetter;
    }),
  );

  const rows = Array.from({ length: rowCount }, (_, row) => {
    const lineWidth = lines[row]?.width ?? MIN_WIDTH;

    return {
      left: (width - lineWidth) / 2,
      right: (width + lineWidth) / 2,
      top: topOf(row),
    } satisfies CutRow;
  });

  return {
    height: topOf(rowCount - 1) + CAP_HEIGHT + MARGIN.bottom,
    letters,
    rows,
    width,
  };
};
