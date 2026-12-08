import { DOT_GAP, keepPoints, linePoints, rectPoints, samplePoints } from "./geometry.ts";
import type { Box, Point, Points } from "./geometry.ts";

type PartKind = "button" | "frame" | "icon" | "image" | "input" | "rule" | "text";

export interface Part {
  /** Painted behind the page's own boxes, as `rule-t` and `rule-b` are. */
  behind?: boolean;
  box: Box;
  key: boolean;
  kind: PartKind;
  strokes: Points[];
}

const KEY_PARTS = 5;
const MAX_PARTS = 260;
const MIN_KEY = 24;
const MAX_ICON = 160;
const MAX_PATH_DATA = 4000;
const BACKGROUND_SHARE = 0.6;

const SKIPPED = "script, style, template, noscript, [data-draw-skip]";
const HEADER = "[data-draw-header]";
const LOADER = ".wireframe";
const MEDIA = "img, canvas, video, iframe";
const FIELDS = "input, textarea, select";
const GEOMETRY = "path, circle, ellipse, rect, line, polyline, polygon";
const UNDRAWN_GEOMETRY = "defs, clipPath, mask, symbol";

const px = (length: string) => Number(/^-?[\d.]+(?:e[+-]?\d+)?/u.exec(length)?.[0] ?? 0);

const isPainted = (color: string) => color !== "transparent" && !/[,/] ?0\)$/u.test(color);

const isHidden = (style: CSSStyleDeclaration) =>
  style.display === "none" || style.visibility === "hidden" || Number(style.opacity) < 0.05;

const isOnScreen = ({ x, y, w, h }: Box) =>
  x < window.innerWidth && y < window.innerHeight && x + w > 0 && y + h > 0;

interface Clip {
  bottom: number;
  left: number;
  right: number;
  top: number;
}

const isInside =
  ({ bottom, left, right, top }: Clip) =>
  ({ x, y }: Point) =>
    x >= left && x <= right && y >= top && y <= bottom;

const clipTo = (clip: Clip, style: CSSStyleDeclaration, { x, y, w, h }: Box) => {
  const cutX = style.overflowX !== "visible";
  const cutY = style.overflowY !== "visible";

  return {
    bottom: cutY ? Math.min(clip.bottom, y + h) : clip.bottom,
    left: cutX ? Math.max(clip.left, x) : clip.left,
    right: cutX ? Math.min(clip.right, x + w) : clip.right,
    top: cutY ? Math.max(clip.top, y) : clip.top,
  } satisfies Clip;
};

const clipPart = (part: Part, clip: Clip) => {
  const strokes = part.strokes.flatMap((points) => keepPoints(points, isInside(clip)));

  return strokes.length === 0 ? [] : [{ ...part, strokes }];
};

const boxOf = (rect: DOMRect) =>
  ({ h: rect.height, w: rect.width, x: rect.x, y: rect.y }) satisfies Box;

const kindOf = (element: Element) => {
  if (element.matches(MEDIA)) {
    return "image";
  }

  if (element.matches(FIELDS)) {
    return "input";
  }

  return element.matches("button, [role=button]") ? "button" : "frame";
};

const isTraceable = (outline: Element): outline is SVGGeometryElement =>
  outline instanceof SVGGeometryElement &&
  outline.closest(UNDRAWN_GEOMETRY) === null &&
  (outline.getAttribute("d")?.length ?? 0) <= MAX_PATH_DATA;

const iconPart = (svg: SVGSVGElement, box: Box) =>
  ({
    box,
    key: false,
    kind: "icon",
    strokes: [...svg.querySelectorAll(GEOMETRY)].flatMap((outline) => {
      if (!isTraceable(outline)) {
        return [];
      }

      const matrix = outline.getScreenCTM();

      return matrix === null ? [] : [samplePoints(outline, matrix)];
    }),
  }) satisfies Part;

const borderSides = (style: CSSStyleDeclaration, { x, y, w, h }: Box) => {
  const sides = [
    { color: style.borderTopColor, line: [x, y, x + w, y], width: style.borderTopWidth },
    {
      color: style.borderRightColor,
      line: [x + w, y, x + w, y + h],
      width: style.borderRightWidth,
    },
    {
      color: style.borderBottomColor,
      line: [x, y + h, x + w, y + h],
      width: style.borderBottomWidth,
    },
    { color: style.borderLeftColor, line: [x, y, x, y + h], width: style.borderLeftWidth },
  ] as const;

  return sides.filter(({ color, width }) => px(width) > 0 && isPainted(color));
};

const rulePart = (x1: number, y1: number, x2: number, y2: number) => {
  const right = Math.min(x2, window.innerWidth);
  const bottom = Math.min(y2, window.innerHeight);
  const left = Math.max(x1, 0);
  const top = Math.max(y1, 0);

  return {
    box: { h: bottom - top, w: right - left, x: left, y: top },
    key: false,
    kind: "rule",
    strokes: [linePoints(left, top, right, bottom)],
  } satisfies Part;
};

const pseudoRules = (element: Element, { y }: Box) =>
  ["::before", "::after"].flatMap((pseudo) => {
    const style = getComputedStyle(element, pseudo);

    if (style.content === "none" || style.position !== "absolute" || style.height !== "1px") {
      return [];
    }

    const top = y + px(style.top);

    return top > 0 && top < window.innerHeight
      ? [{ ...rulePart(0, top, window.innerWidth, top), behind: Number(style.zIndex) < 0 }]
      : [];
  });

const boxParts = (element: Element, style: CSSStyleDeclaration, box: Box) => {
  const borders = borderSides(style, box);

  const background =
    box.w * box.h > window.innerWidth * window.innerHeight * BACKGROUND_SHARE &&
    !element.matches(LOADER);

  if (borders.length > 0 && borders.length < 4) {
    return borders.map(({ line: [x1, y1, x2, y2] }) => rulePart(x1, y1, x2, y2));
  }

  const drawn =
    borders.length === 4 ||
    isPainted(style.backgroundColor) ||
    style.boxShadow !== "none" ||
    element.matches(`${MEDIA}, ${FIELDS}`);

  if (!drawn || background) {
    return [];
  }

  const radius = px(style.borderTopLeftRadius);

  return [
    { box, key: false, kind: kindOf(element), strokes: rectPoints(box, radius) },
  ] satisfies Part[];
};

const textParts = (node: Text) => {
  if (node.data.trim() === "") {
    return [];
  }

  const range = document.createRange();
  range.selectNodeContents(node);

  const strokes = [...range.getClientRects()].flatMap((rect) => {
    const { x, y, w, h } = boxOf(rect);
    const middle = y + h * 0.56;

    return w > 1 && isOnScreen({ h, w, x, y }) ? [linePoints(x, middle, x + w, middle)] : [];
  });

  return strokes.length === 0
    ? []
    : ([
        { box: boxOf(range.getBoundingClientRect()), key: false, kind: "text", strokes },
      ] satisfies Part[]);
};

const placeholderParts = (element: Element, style: CSSStyleDeclaration, { x, y, w, h }: Box) => {
  const isField = element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement;

  if (!isField || element.placeholder === "" || element.value !== "") {
    return [];
  }

  const size = px(style.fontSize);
  const left = x + px(style.paddingLeft);
  const room = w - px(style.paddingLeft) - px(style.paddingRight);
  const width = Math.min(room, element.placeholder.length * size * 0.5);
  const multiline = element instanceof HTMLTextAreaElement;
  const middle = multiline ? y + px(style.paddingTop) + size * 0.75 : y + h / 2;

  return [
    {
      box: { h: size, w: width, x: left, y: middle - size / 2 },
      key: false,
      kind: "text",
      strokes: [linePoints(left, middle, left + width, middle)],
    },
  ] satisfies Part[];
};

interface Survey {
  opaque: Box[];
  parts: Part[];
  viewport: Clip;
}

const add = ({ parts }: Survey, clip: Clip, found: Part[]) => {
  parts.push(...found.flatMap((part) => clipPart(part, clip)));
};

interface Place {
  box: Box;
  clip: Clip;
  survey: Survey;
}

const addIcon = (svg: SVGSVGElement, { box, clip, survey }: Place) => {
  if (box.w <= MAX_ICON && box.h <= MAX_ICON) {
    add(survey, clip, [iconPart(svg, box)]);
  }
};

const addBox = (element: Element, style: CSSStyleDeclaration, { box, clip, survey }: Place) => {
  const boxes = boxParts(element, style, box);
  const placeholder = placeholderParts(element, style, box);
  add(survey, clip, [...pseudoRules(element, box), ...boxes, ...placeholder]);

  if (boxes.length > 0 && (isPainted(style.backgroundColor) || element.matches(MEDIA))) {
    survey.opaque.push(box);
  }
};

const collect = (element: Element, survey: Survey, outerClip: Clip) => {
  const isHeader = element.matches(HEADER);

  if (element.matches(SKIPPED)) {
    return;
  }

  const style = getComputedStyle(element);

  if (isHidden(style)) {
    return;
  }

  const box = boxOf(element.getBoundingClientRect());
  const sized = box.w > 0 && box.h > 0;
  const screenReaderOnly = sized && box.w <= 1 && box.h <= 1;

  if (screenReaderOnly || (sized && !isOnScreen(box))) {
    return;
  }

  const clip = isHeader ? survey.viewport : outerClip;

  if (element instanceof SVGSVGElement) {
    if (sized) {
      addIcon(element, { box, clip, survey });
    }

    return;
  }

  if (sized) {
    addBox(element, style, { box, clip, survey });
  }

  const innerClip = sized ? clipTo(clip, style, box) : clip;

  for (const child of element.childNodes) {
    if (child instanceof Text) {
      add(survey, innerClip, textParts(child));
    } else if (child instanceof Element) {
      collect(child, survey, innerClip);
    }
  }
};

const area = ({ box }: Part) => Math.max(box.w, DOT_GAP) * Math.max(box.h, DOT_GAP);

const outlineId = ({ box, kind }: Part) => {
  const place = [box.x, box.y, box.w, box.h].map((value) => Math.round(value / 2)).join(" ");

  return `${kind === "rule" || kind === "text" ? kind : "outline"} ${place}`;
};

const isInteractive = ({ kind }: Part) => kind === "button" || kind === "input";

const isKeyable = ({ box, kind }: Part) =>
  kind !== "text" && kind !== "rule" && kind !== "icon" && Math.min(box.w, box.h) >= MIN_KEY;

const covers =
  ({ x, y }: Point) =>
  (box: Box) =>
    x > box.x && x < box.x + box.w && y > box.y + 1 && y < box.y + box.h - 1;

const uncovered = (part: Part, opaque: Box[]) => {
  const strokes = part.strokes.flatMap((points) =>
    keepPoints(points, (point) => !opaque.some(covers(point))),
  );

  return strokes.length === 0 ? [] : [{ ...part, strokes }];
};

/** Where the page's content starts, below its header. */
export const headerBottom = (root: Element) => {
  const bottoms = [...root.querySelectorAll(HEADER)].map(
    (header) => header.getBoundingClientRect().bottom,
  );

  return Math.max(0, ...bottoms);
};

/** Everything the root shows on screen, as dotted strokes in viewport coordinates, top to bottom. */
export const measurePage = (root: Element) => {
  const viewport = { bottom: window.innerHeight, left: 0, right: window.innerWidth, top: 0 };
  const survey: Survey = { opaque: [], parts: [], viewport };

  for (const child of root.children) {
    collect(child, survey, { ...viewport, top: headerBottom(root) });
  }

  const visible = survey.parts.flatMap((part) =>
    part.behind === true ? uncovered(part, survey.opaque) : [part],
  );

  const unique = [...new Map(visible.map((part) => [outlineId(part), part])).values()];
  const kept = unique.toSorted((a, b) => area(b) - area(a)).slice(0, MAX_PARTS);

  const keys = new Set(
    kept
      .filter(isKeyable)
      .toSorted((a, b) => Number(isInteractive(b)) - Number(isInteractive(a)) || area(b) - area(a))
      .slice(0, KEY_PARTS),
  );

  return kept
    .map((part) => ({ ...part, key: keys.has(part) }))
    .toSorted((a, b) => a.box.y - b.box.y || a.box.x - b.box.x);
};
