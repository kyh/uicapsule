import { noop } from "@tanstack/react-query";

import { measurePage } from "./measure.ts";
import type { Part } from "./measure.ts";
import { DRAW_MS, HOLD_MS, REVEAL_MS, drawCover, drawFrame } from "./render.ts";

const SKIP_EVENTS = ["pointerdown", "keydown", "input", "wheel", "touchmove", "resize"] as const;

const TIME_LIMIT_MS = 4000;

const PENDING = "[data-page-pending]";

const MAX_HOLD_MS = 1500;

const SETTLE_MS = [300, 600] as const;

const REMEASURE_GAP_MS = 100;

const MAX_STEP_MS = 100;

const release = () => {
  if (document.documentElement.dataset.draw === "pending") {
    delete document.documentElement.dataset.draw;
  }
};

/**
 * Covers the page with an opaque canvas, traces what is under it, then uncovers it. The page itself
 * is never styled, so it lays out, loads and takes clicks as usual. While the page holds a
 * `data-page-pending` the tracing waits, up to a limit. Any input uncovers it at once.
 * Returns a cancel.
 */
export const startPageDraw = (canvas: HTMLCanvasElement) => {
  const root = document.querySelector<HTMLElement>("[data-draw-page]");
  const context = canvas.getContext("2d");
  const tooLate = document.documentElement.dataset.draw === "late";

  if (
    !root ||
    !context ||
    tooLate ||
    document.hidden ||
    matchMedia("(prefers-reduced-motion: reduce)").matches
  ) {
    release();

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
    width,
  };

  drawCover(sheet);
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

  const limit = setTimeout(stop, TIME_LIMIT_MS);

  for (const name of SKIP_EVENTS) {
    window.addEventListener(
      name,
      (event) => {
        if (name !== "resize" || event.target === window) {
          stop();
        }
      },
      { capture: true, passive: true, signal: listeners.signal },
    );
  }

  const begin = (startedAt: number) => {
    let parts: Part[] = [];
    let measuredAt: number | null = null;
    let age = 0;
    let elapsed = 0;
    let drawnAt = startedAt;
    let scrolledAt = window.scrollY;

    const advance = (step: number) => {
      age += step;

      const held =
        elapsed <= HOLD_MS && age < HOLD_MS + MAX_HOLD_MS && root.querySelector(PENDING) !== null;

      elapsed = held ? Math.min(elapsed + step, HOLD_MS) : elapsed + step;
    };

    const isStale = () => {
      if (measuredAt === null) {
        return elapsed > HOLD_MS;
      }

      const last = measuredAt;

      return (
        elapsed < REVEAL_MS &&
        elapsed - last > REMEASURE_GAP_MS &&
        (changed ||
          window.scrollY !== scrolledAt ||
          SETTLE_MS.some((at) => last < at && elapsed >= at))
      );
    };

    const tick = (now: number) => {
      advance(Math.min(now - drawnAt, MAX_STEP_MS));
      drawnAt = now;

      if (elapsed >= DRAW_MS) {
        stop();

        return;
      }

      if (isStale()) {
        parts = measurePage(root);
        measuredAt = elapsed;
        scrolledAt = window.scrollY;
        changed = false;
      }

      drawFrame(sheet, parts, { age, elapsed });
      frame = requestAnimationFrame(tick);
    };

    tick(startedAt);
  };

  frame = requestAnimationFrame(begin);

  return stop;
};
