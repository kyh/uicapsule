export const BOOK = { height: 725, thickness: 60, width: 500 };

export const SEAL = { radius: 39, x: 250, y: 361 };

export const FOIL_WEBS = [
  { bottom: 88, ink: "foil", top: 38 },
  { bottom: 262, ink: "title", top: 98 },
  { bottom: 424, ink: "foil", top: 298 },
  { bottom: 614, ink: "pigment", top: 470 },
  { bottom: 694, ink: "foil", top: 624 },
] as const;

const FRAME = { inset: 25, weight: 2.6 };

const SERIF =
  '"Cormorant Garamond", "Cormorant", Garamond, "Hoefler Text", "Times New Roman", serif';

const SANS = 'Inter, "Helvetica Neue", Arial, sans-serif';
const TITLE_SPACE = { bottom: 252, top: 142 };

const COVER_FONTS = [`500 50px ${SERIF}`, `600 24px ${SERIF}`, `500 12px ${SANS}`];

export const loadCoverFonts = async () => {
  await Promise.allSettled(COVER_FONTS.map(async (font) => await document.fonts.load(font, "Ag")));
};

export interface CoverCopy {
  author: string;
  edition: string;
  note: string;
  overline: string;
  subtitle: string;
  title: string;
}

export interface CoverInks {
  foil: string;
  frame: string;
  pigment: string;
  title: string;
}

interface LineStyle {
  font: (size: number) => string;
  limit: number;
  size: number;
  tracking: number;
}

const serif = (weight: number) => (size: number) => `${String(weight)} ${String(size)}px ${SERIF}`;
const sans = (weight: number) => (size: number) => `${String(weight)} ${String(size)}px ${SANS}`;

const drawLine = (
  context: CanvasRenderingContext2D,
  text: string,
  y: number,
  { font, limit, size, tracking }: LineStyle,
) => {
  const glyphs = Array.from(text, String);

  const measure = (fontSize: number) => {
    context.font = font(fontSize);

    return glyphs.reduce(
      (width, glyph) => width + context.measureText(glyph).width + tracking * fontSize,
      -tracking * fontSize,
    );
  };

  const natural = measure(size);
  const fitted = natural > limit ? size * (limit / natural) : size;
  let x = (BOOK.width - measure(fitted)) / 2;

  for (const glyph of glyphs) {
    context.fillText(glyph, x, y);
    x += context.measureText(glyph).width + tracking * fitted;
  }
};

const titleLines = (title: string) => {
  const words = title.toUpperCase().split(/\s+/u).filter(Boolean);
  const lineCount = Math.min(3, words.length);
  const target = words.join(" ").length / Math.max(1, lineCount);
  const lines: string[] = [];

  for (const word of words) {
    const line = lines.at(-1);

    if (line !== undefined && (line.length + word.length / 2 < target || lines.length === 3)) {
      lines[lines.length - 1] = `${line} ${word}`;
    } else {
      lines.push(word);
    }
  }

  return lines;
};

const drawTitle = (context: CanvasRenderingContext2D, { overline, title }: CoverCopy) => {
  drawLine(context, overline.toUpperCase(), 130, {
    font: serif(500),
    limit: 380,
    size: 27,
    tracking: 0.5,
  });

  const lines = titleLines(title);
  const height = TITLE_SPACE.bottom - TITLE_SPACE.top;
  const leading = Math.min(51, height / Math.max(1, lines.length));

  for (const [index, line] of lines.entries()) {
    drawLine(context, line, TITLE_SPACE.top + leading * (index + 0.86), {
      font: serif(500),
      limit: 392,
      size: Math.min(55, leading * 1.09),
      tracking: -0.01,
    });
  }
};

const drawParagraph = (
  context: CanvasRenderingContext2D,
  text: string,
  y: number,
  leading: number,
  style: LineStyle,
) => {
  for (const [index, line] of text.split("\n").slice(0, 2).entries()) {
    drawLine(context, line.toUpperCase(), y + index * leading, style);
  }
};

export const paintCover = (
  context: CanvasRenderingContext2D,
  copy: CoverCopy,
  inks: CoverInks,
  scale: number,
) => {
  context.setTransform(scale, 0, 0, scale, 0, 0);
  context.textBaseline = "alphabetic";
  context.textAlign = "left";

  context.strokeStyle = inks.frame;
  context.lineWidth = FRAME.weight;
  context.strokeRect(
    FRAME.inset,
    FRAME.inset,
    BOOK.width - FRAME.inset * 2,
    BOOK.height - FRAME.inset * 2,
  );

  context.fillStyle = inks.foil;
  drawLine(context, copy.edition.toUpperCase(), 66, {
    font: sans(500),
    limit: 380,
    size: 11.5,
    tracking: 0.3,
  });

  context.fillStyle = inks.title;
  drawTitle(context, copy);

  context.fillStyle = inks.foil;
  context.beginPath();
  context.arc(SEAL.x, SEAL.y, SEAL.radius, 0, Math.PI * 2);
  context.fill();

  context.fillStyle = inks.pigment;
  drawParagraph(context, copy.subtitle, 502, 21, {
    font: sans(500),
    limit: 390,
    size: 13.2,
    tracking: 0.05,
  });
  drawParagraph(context, copy.note, 582, 17, {
    font: sans(500),
    limit: 390,
    size: 11,
    tracking: 0.05,
  });

  context.fillStyle = inks.foil;
  context.fillRect(BOOK.width / 2 - 11, 631, 22, 1.8);
  drawLine(context, copy.author, 667, {
    font: serif(600),
    limit: 380,
    size: 26,
    tracking: 0.05,
  });
};
