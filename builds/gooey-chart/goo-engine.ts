import { createGooRenderer } from "./goo-renderer";
import type { GooLook } from "./goo-renderer";
import { createGooSimulation } from "./goo-simulation";
import type { GooItem, GooMaterial, Point } from "./goo-simulation";

export interface GooSettings extends GooLook, GooMaterial {
  autoPlay: boolean;
  calm: boolean;
}

interface GooEngineEvents {
  onTour: (id: string | null) => void;
  onLap: () => void;
  onSight: (x: number, y: number, locked: boolean) => void;
}

const RESUME_AFTER = 3;
const LAP = 8;

const between = (value: number, start: number, end: number) => value >= start && value < end;

const ease = (value: number) => {
  const t = Math.min(Math.max(value, 0), 1);

  return t * t * (3 - 2 * t);
};

export const createGooEngine = (
  canvas: HTMLCanvasElement,
  initial: GooSettings,
  events: GooEngineEvents,
) => {
  const simulation = createGooSimulation();
  let renderer = createGooRenderer(canvas);
  let settings = initial;
  let items: GooItem[] = [];
  let frame = 0;
  let last = 0;
  let quality = 1;
  let frameCost = 16;
  let lastTuned = 0;
  let sinceInput = RESUME_AFTER;
  let tourTime = 0;
  let lap = 0;
  let toured: string | null = null;
  let tug: Point | null = null;
  let userActive: string | null = null;
  let held: string | null = null;
  let sight = { locked: false, x: 0, y: 0 };

  const measure = () => {
    const density = Math.min(window.devicePixelRatio || 1, 2) * quality;
    canvas.width = Math.max(1, Math.round(canvas.clientWidth * density));
    canvas.height = Math.max(1, Math.round(canvas.clientHeight * density));
    simulation.frameTo(canvas.clientWidth / Math.max(canvas.clientHeight, 1));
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

  const show = (id: string | null) => {
    if (id !== toured) {
      toured = id;
      events.onTour(id);
    }
  };

  const dropTug = () => {
    if (tug !== null) {
      tug = null;
      simulation.release();
    }
  };

  const stopTour = () => {
    dropTug();
    show(null);
    tourTime = 0;
  };

  const pullAlong = (id: string, progress: number) => {
    if (tug === null) {
      tug = simulation.locate(id);

      if (tug !== null) {
        simulation.isolate(null);
        simulation.grab(id, tug);
      }
    }

    if (tug !== null) {
      const side = tug.x >= 0 ? 1 : -1;
      const swing = Math.sin(progress * Math.PI * 1.4) * 0.22;
      simulation.drag({
        x: tug.x + side * ease(progress) * 1.05,
        y: tug.y * (1 - ease(progress)) + swing,
      });
    }
  };

  const present = (offset: number) => {
    show(items.at((lap + offset) % items.length)?.id ?? null);
  };

  const tour = (seconds: number) => {
    tourTime += seconds;

    if (tourTime >= LAP) {
      tourTime = 0;
      lap += 1;
      events.onLap();
    }

    if (between(tourTime, 1.2, 2.7)) {
      present(0);
    } else if (between(tourTime, 3.5, 5.2)) {
      present(2);

      if (toured !== null) {
        pullAlong(toured, (tourTime - 3.5) / 1.35);
      }
    } else if (between(tourTime, 6, 7.2)) {
      present(3);
    } else {
      dropTug();
      show(null);
    }

    simulation.isolate(tug === null ? toured : null);
  };

  const aim = (seconds: number) => {
    const id = held ?? userActive ?? toured;
    const spot = id === null ? null : simulation.locate(id);
    const goal = spot ?? { x: 0, y: 0 };
    const follow = settings.calm ? 1 : 1 - Math.exp(-seconds * 13);
    sight = {
      locked: spot !== null,
      x: sight.x + (goal.x - sight.x) * follow,
      y: sight.y + (goal.y - sight.y) * follow,
    };
    const unit = canvas.clientHeight / 2;
    events.onSight(sight.x * unit, -sight.y * unit, sight.locked);
  };

  const tick = (now: number) => {
    const elapsed = now - last;
    const seconds = Math.min(elapsed / 1000, 0.1);
    last = now;
    tuneQuality(now, elapsed);

    if (held === null && userActive === null) {
      sinceInput += seconds;
    }

    if (settings.autoPlay && !settings.calm && items.length > 0 && sinceInput >= RESUME_AFTER) {
      tour(seconds);
    } else if (toured !== null || tug !== null) {
      stopTour();
      simulation.isolate(userActive);
    }

    simulation.advance(seconds, settings, settings.calm);
    const reading = simulation.read();
    renderer?.draw(reading, settings);
    aim(seconds);

    const resting = settings.calm && held === null && reading.energy < 0.015;
    frame = resting ? 0 : requestAnimationFrame(tick);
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
    renderer = createGooRenderer(canvas);
    wake();
  };

  const takeOver = () => {
    stopTour();
    sinceInput = 0;
    wake();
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
    pour(next: GooItem[]) {
      items = next;
      simulation.pour(next);
      wake();
    },

    configure(next: GooSettings) {
      settings = next;
      wake();
    },

    isolate(id: string | null) {
      if (id !== userActive) {
        takeOver();
        userActive = id;
        simulation.isolate(id);
      }
    },

    hit(point: Point) {
      return simulation.hit(point);
    },

    grab(id: string, point: Point) {
      takeOver();
      held = id;
      simulation.grab(id, point);
    },

    drag(point: Point) {
      if (held !== null) {
        simulation.drag(point);
        wake();
      }
    },

    release() {
      if (held !== null) {
        held = null;
        sinceInput = 0;
        simulation.release();
      }
    },

    dispose() {
      sleep();
      observer.disconnect();
      canvas.removeEventListener("webglcontextlost", onLost);
      canvas.removeEventListener("webglcontextrestored", onRestored);
      document.removeEventListener("visibilitychange", onVisibility);
      renderer?.dispose();
    },
  };
};

export type GooEngine = ReturnType<typeof createGooEngine>;
