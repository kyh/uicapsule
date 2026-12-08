import { noop } from "@tanstack/react-query";

import { headerBottom, measurePage } from "./measure.ts";
import type { Part } from "./measure.ts";
import { DRAW_MS, HOLD_MS, REVEAL_MS, drawCover, drawFrame } from "./render.ts";

const SKIP_EVENTS = ["pointerdown", "keydown", "input", "wheel", "touchmove", "resize"] as const;

const PENDING = "[data-page-pending]";

const PAGE_LOAD = { limitMs: 4000, maxHoldMs: 1500, speed: 1, underHeader: false };

const IN_APP_LOAD = { limitMs: 10_000, maxHoldMs: 9000, speed: 2, underHeader: true };

const SETTLE_MS = [300, 600] as const;

const REMEASURE_GAP_MS = 100;

const MAX_STEP_MS = 100;

const release = () => {
  delete document.documentElement.dataset.draw;
};

const isPending = (root: Element) =>
  [...root.querySelectorAll(PENDING)].some((element) => element.checkVisibility());

const draw = (canvas: HTMLCanvasElement, root: Element, load: typeof PAGE_LOAD) => {
  const context = canvas.getContext("2d");
  const tooLate = document.documentElement.dataset.draw === "late";

  if (
    !context ||
    tooLate ||
    document.hidden ||
    matchMedia("(prefers-reduced-motion: reduce)").matches
  ) {
    release();

    return { isRunning: () => false, stop: noop };
  }

  const width = window.innerWidth;
  const height = window.innerHeight;
  const scale = Math.min(window.devicePixelRatio, 2);
  canvas.width = width * scale;
  canvas.height = height * scale;
  canvas.style.display = "block";
  context.scale(scale, scale);

  const top = load.underHeader ? headerBottom(root) : 0;
  context.beginPath();
  context.rect(0, top, width, height - top);
  context.clip();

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
  let running = true;
  const listeners = new AbortController();

  const observer = new MutationObserver(() => {
    changed = true;
  });

  observer.observe(root, { characterData: true, childList: true, subtree: true });

  const stop = () => {
    if (!running) {
      return;
    }

    running = false;
    cancelAnimationFrame(frame);
    clearTimeout(limit);
    listeners.abort();
    observer.disconnect();
    canvas.style.display = "";
    release();
  };

  const limit = setTimeout(stop, load.limitMs);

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

      const held = elapsed <= HOLD_MS && age < HOLD_MS + load.maxHoldMs && isPending(root);
      const next = elapsed + step * load.speed;

      elapsed = held ? Math.min(next, HOLD_MS) : next;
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
        parts = measurePage(root).filter(({ box }) => box.y + box.h > top);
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

  return { isRunning: () => running, stop };
};

/**
 * Covers the page with an opaque canvas, traces what is under it, then uncovers it. The page itself
 * is never styled, so it lays out, loads and takes clicks as usual. While the page holds a
 * `data-page-pending` the tracing waits, up to a limit. Any input uncovers it at once.
 *
 * Draws the page as it loads, then, each time a client navigation leaves it pending, draws what is
 * below the header at twice the pace. A navigation that has nothing to load plays nothing.
 * Returns a cancel.
 */
export const startPageDraw = (canvas: HTMLCanvasElement) => {
  const root = document.querySelector("[data-draw-page]");

  if (!root) {
    release();

    return noop;
  }

  let drawing = draw(canvas, root, PAGE_LOAD);
  let pending = isPending(root);

  const observer = new MutationObserver(() => {
    const wasPending = pending;
    pending = isPending(root);

    if (pending && !wasPending && !drawing.isRunning()) {
      drawing = draw(canvas, root, IN_APP_LOAD);
    }
  });

  observer.observe(root, { childList: true, subtree: true });

  return () => {
    observer.disconnect();
    drawing.stop();
  };
};
