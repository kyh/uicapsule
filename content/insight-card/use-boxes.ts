import { useCallback, useRef, useState } from "react";

export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

const boxOf = (element: Element, origin: { left: number; top: number }) => {
  const rect = element.getBoundingClientRect();

  const box: Box = {
    height: rect.height,
    left: rect.left - origin.left,
    top: rect.top - origin.top,
    width: rect.width,
  };

  return box;
};

export interface CardLayout {
  words: readonly Box[];
  dots: readonly Box[];
  eye: Box | null;
  em: number;
}

const EMPTY: CardLayout = { dots: [], em: 16, eye: null, words: [] };

export const useCardLayout = () => {
  const [layout, setLayout] = useState(EMPTY);
  const observerRef = useRef<ResizeObserver>(null);

  const ref = useCallback((card: HTMLElement | null) => {
    observerRef.current?.disconnect();

    if (!card) {
      return;
    }

    const measure = () => {
      const frame = card.getBoundingClientRect();
      const origin = { left: frame.left + card.clientLeft, top: frame.top + card.clientTop };
      const eye = card.querySelector("[data-eye]");

      setLayout({
        dots: Array.from(card.querySelectorAll("[data-dot]"), (dot) => boxOf(dot, origin)),
        em: Number(getComputedStyle(card).fontSize.replace("px", "")),
        eye: eye && boxOf(eye, origin),
        words: Array.from(card.querySelectorAll("[data-word]"), (word) => boxOf(word, origin)),
      });
    };

    measure();
    observerRef.current = new ResizeObserver(measure);
    observerRef.current.observe(card);

    for (const block of card.querySelectorAll("[data-flow]")) {
      observerRef.current.observe(block);
    }
  }, []);

  return { layout, ref };
};

export const linesOf = (boxes: readonly Box[]) => {
  const lines: Box[] = [];

  for (const box of boxes) {
    const line = lines.at(-1);

    const continues =
      line !== undefined && Math.abs(line.top - box.top) < 2 && box.left >= line.left;

    if (line && continues) {
      line.width = box.left + box.width - line.left;
    } else {
      lines.push({ ...box });
    }
  }

  return lines;
};
