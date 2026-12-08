import { noop } from "@tanstack/react-query";

import { headerBottom, measurePage } from "./measure.ts";
import { DRAW_MS, REVEAL_MS, drawCover, drawFrame } from "./render.ts";

const SKIP_EVENTS = ["pointerdown", "keydown", "input", "wheel", "touchmove", "resize"] as const;

const TIME_LIMIT_MS = 4000;

const SETTLE_MS = [120, 600] as const;

const REMEASURE_GAP_MS = 100;

const release = () => {
  if (document.documentElement.dataset.draw === "pending") {
    delete document.documentElement.dataset.draw;
  }
};

interface PageDrawOptions {
  canvas: HTMLCanvasElement;
  onFinish: () => void;
  /** The first draw covers the header too; later ones only what is below it. */
  wholePage: boolean;
}

/**
 * Covers the page with an opaque canvas, traces what is under it, then uncovers it. The page itself
 * is never styled, so it lays out, loads and takes clicks as usual. Any input uncovers it at once.
 * Returns a cancel.
 */
export const startPageDraw = ({ canvas, onFinish, wholePage }: PageDrawOptions) => {
  const root = document.querySelector<HTMLElement>("[data-draw-page]");
  const context = canvas.getContext("2d");
  const tooLate = wholePage && document.documentElement.dataset.draw === "late";

  if (
    !root ||
    !context ||
    tooLate ||
    document.hidden ||
    matchMedia("(prefers-reduced-motion: reduce)").matches
  ) {
    release();
    onFinish();

    return noop;
  }

  const width = window.innerWidth;
  const height = window.innerHeight;
  const scale = Math.min(window.devicePixelRatio, 2);
  canvas.width = width * scale;
  canvas.height = height * scale;
  canvas.style.display = "block";
  context.scale(scale, scale);

  const { color, fontFamily } = getComputedStyle(canvas);

  const sheet = {
    context,
    font: fontFamily,
    height,
    ink: color,
    paper: getComputedStyle(document.body).backgroundColor,
    top: wholePage ? 0 : headerBottom(root),
    width,
  };

  drawCover(sheet, 0);
  release();

  let frame = 0;
  let changed = false;
  const listeners = new AbortController();

  const observer = new MutationObserver(() => {
    changed = true;
  });

  observer.observe(root, { characterData: true, childList: true, subtree: true });

  const stop = () => {
    cancelAnimationFrame(frame);
    clearTimeout(limit);
    listeners.abort();
    observer.disconnect();
    canvas.style.display = "";
    release();
  };

  const finish = () => {
    stop();
    onFinish();
  };

  const limit = setTimeout(finish, TIME_LIMIT_MS);

  for (const name of SKIP_EVENTS) {
    window.addEventListener(
      name,
      (event) => {
        if (name !== "resize" || event.target === window) {
          finish();
        }
      },
      { capture: true, passive: true, signal: listeners.signal },
    );
  }

  const begin = (startedAt: number) => {
    let parts = measurePage(root, wholePage);
    let measuredAt = 0;
    let scrolledAt = window.scrollY;

    const isStale = (elapsed: number) =>
      elapsed < REVEAL_MS &&
      elapsed - measuredAt > REMEASURE_GAP_MS &&
      (changed ||
        window.scrollY !== scrolledAt ||
        SETTLE_MS.some((at) => measuredAt < at && elapsed >= at));

    const tick = (now: number) => {
      const elapsed = now - startedAt;

      if (elapsed >= DRAW_MS) {
        finish();

        return;
      }

      if (isStale(elapsed)) {
        parts = measurePage(root, wholePage);
        measuredAt = elapsed;
        scrolledAt = window.scrollY;
        changed = false;
      }

      drawFrame(sheet, parts, elapsed);
      frame = requestAnimationFrame(tick);
    };

    tick(startedAt);
  };

  frame = requestAnimationFrame(begin);

  return stop;
};
