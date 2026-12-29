import type { Ground } from "./garden";

const CELL = 4;

const textNodes = (element: Element) => {
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  const nodes: Node[] = [];
  let node = walker.nextNode();

  while (node) {
    nodes.push(node);
    node = walker.nextNode();
  }

  return nodes;
};

export const readGround = (root: HTMLElement) => {
  const frame = root.getBoundingClientRect();
  const cols = Math.ceil(frame.width / CELL);
  const rows = Math.ceil(frame.height / CELL);
  const context = document.createElement("canvas").getContext("2d", { willReadFrequently: true });

  if (!context || cols === 0 || rows === 0) {
    return null;
  }

  context.canvas.width = cols;
  context.canvas.height = rows;
  context.scale(1 / CELL, 1 / CELL);
  context.textBaseline = "alphabetic";

  for (const element of root.querySelectorAll("[data-ground]")) {
    const style = getComputedStyle(element);
    context.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;

    if ("letterSpacing" in context) {
      context.letterSpacing = style.letterSpacing === "normal" ? "0px" : style.letterSpacing;
    }

    for (const node of textNodes(element)) {
      const range = document.createRange();
      range.selectNodeContents(node);
      const box = range.getBoundingClientRect();
      const text = node.textContent ?? "";
      const metrics = context.measureText(text);
      const ascent = metrics.fontBoundingBoxAscent;
      const share = ascent / (ascent + metrics.fontBoundingBoxDescent);
      context.fillText(text, box.left - frame.left, box.top - frame.top + box.height * share);
    }
  }

  const { data } = context.getImageData(0, 0, cols, rows);

  const solid = Uint8Array.from({ length: cols * rows }, (_, index) =>
    (data[index * 4 + 3] ?? 0) > 110 ? 1 : 0,
  );

  return { cell: CELL, cols, rows, solid } satisfies Ground;
};
