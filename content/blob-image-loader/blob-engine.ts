import { createBlobMotion } from "./blob-motion";
import type { BlobSettings } from "./blob-motion";
import { createBlobRenderer } from "./blob-renderer";
import type { BlobLook } from "./blob-renderer";

export interface BlobEngineSettings extends BlobSettings, BlobLook {
  calm: boolean;
}

const CALM_FADE = 320;

export const createBlobEngine = (
  canvas: HTMLCanvasElement,
  initial: BlobEngineSettings,
  onClosed: () => void,
) => {
  const motion = createBlobMotion();
  let renderer = createBlobRenderer(canvas);
  let settings = initial;
  let open = false;
  let closed = true;
  let frame = 0;
  let last = 0;
  let density = 1;
  let quality = 1;
  let frameCost = 16;
  let lastTuned = 0;
  let fade: Animation | null = null;

  const measure = () => {
    density = Math.min(window.devicePixelRatio || 1, 2) * quality;
    canvas.width = Math.max(1, Math.round(canvas.clientWidth * density));
    canvas.height = Math.max(1, Math.round(canvas.clientHeight * density));
  };

  const tuneQuality = (now: number, elapsed: number) => {
    frameCost += (Math.min(elapsed, 200) - frameCost) * 0.12;

    if (now - lastTuned < 800) {
      return;
    }

    if (frameCost > 38 && quality > 0.5) {
      quality = Math.max(0.5, quality * 0.8);
      lastTuned = now;
      measure();
    } else if (frameCost < 19 && quality < 1) {
      quality = Math.min(1, quality * 1.2);
      lastTuned = now;
      measure();
    }
  };

  const report = () => {
    if (!closed && motion.isClosed()) {
      closed = true;
      onClosed();
    }
  };

  const tick = (now: number) => {
    const elapsed = now - last;
    const seconds = Math.min(elapsed / 1000, 0.05);
    last = now;
    tuneQuality(now, elapsed);

    const still = settings.calm ? { ...settings, sparks: 0, speed: 0 } : settings;
    const pose = motion.advance(settings.calm ? 0 : seconds, open, still);
    renderer?.draw(pose, settings, density);

    if (!settings.calm) {
      report();
    }

    const done = open && motion.isOpen();
    canvas.style.visibility = done && !settings.calm ? "hidden" : "visible";
    frame = done || settings.calm ? 0 : requestAnimationFrame(tick);
  };

  const wake = () => {
    if (frame === 0 && !document.hidden) {
      last = performance.now();
      frame = requestAnimationFrame(tick);
    }
  };

  const sleep = () => {
    cancelAnimationFrame(frame);
    frame = 0;
  };

  const onVisibility = () => {
    if (document.hidden) {
      sleep();
    } else {
      wake();
    }
  };

  const onLost = (event: Event) => {
    event.preventDefault();
    renderer = null;
  };

  const onRestored = () => {
    renderer = createBlobRenderer(canvas);
    wake();
  };

  const crossfade = () => {
    fade?.cancel();
    fade = canvas.animate([{ opacity: open ? 1 : 0 }, { opacity: open ? 0 : 1 }], {
      duration: CALM_FADE,
      easing: "ease",
      fill: "forwards",
    });
    fade.addEventListener("finish", () => {
      if (!open) {
        closed = true;
        onClosed();
      }
    });
  };

  const observer = new ResizeObserver(() => {
    measure();
    wake();
  });

  measure();
  observer.observe(canvas);
  canvas.addEventListener("webglcontextlost", onLost);
  canvas.addEventListener("webglcontextrestored", onRestored);
  document.addEventListener("visibilitychange", onVisibility);
  wake();

  return {
    configure(next: BlobEngineSettings) {
      settings = next;

      if (!next.calm && fade !== null) {
        fade.cancel();
        fade = null;
        motion.finish(open);
      }

      wake();
    },

    reveal(next: boolean) {
      if (next === open) {
        return;
      }

      open = next;
      closed = false;

      if (settings.calm) {
        crossfade();
      }

      wake();
    },

    lean(clientX: number, clientY: number) {
      const box = canvas.getBoundingClientRect();
      const half = box.width / 2;
      motion.lean((clientX - box.left - half) / half, (box.top + box.height / 2 - clientY) / half);
    },

    settle() {
      motion.lean(0, 0);
    },

    poke() {
      motion.poke();
    },

    dispose() {
      sleep();
      fade?.cancel();
      observer.disconnect();
      canvas.removeEventListener("webglcontextlost", onLost);
      canvas.removeEventListener("webglcontextrestored", onRestored);
      document.removeEventListener("visibilitychange", onVisibility);
      renderer?.dispose();
    },
  };
};

export type BlobEngine = ReturnType<typeof createBlobEngine>;
