import { createOrbRenderer } from "./orb-renderer";
import type { OrbLook } from "./orb-renderer";
import { createOrbSimulation, isOnOrb } from "./orb-simulation";
import type { OrbMaterial, OrbReading, Point } from "./orb-simulation";

export type OrbPhase = "idle" | "tracking" | "contact" | "settling" | "probe";

export interface OrbSettings extends OrbLook, Omit<OrbMaterial, "drift"> {
  speed: number;
  autoPlay: boolean;
  calm: boolean;
}

interface OrbEngineEvents {
  onPhase: (phase: OrbPhase) => void;
  onReading: (reading: OrbReading) => void;
  onProbe: (x: number, y: number, visible: boolean, pressed: boolean) => void;
  onBody: (reading: OrbReading, unit: number) => void;
}

interface Gesture {
  at: number;
  hold: number;
  from: Point;
  bend: Point;
  to: Point;
}

const still = (at: number, x: number, y: number) => ({
  at,
  bend: { x, y },
  from: { x, y },
  hold: 0.16,
  to: { x, y },
});

const TOUR_LENGTH = 9.6;

const TOUR: Gesture[] = [
  still(0.7, 0.42, 0.34),
  {
    at: 2.6,
    bend: { x: 0.1, y: -0.75 },
    from: { x: -0.62, y: -0.1 },
    hold: 1.3,
    to: { x: 1.15, y: 0.5 },
  },
  still(5.6, -0.4, 0.42),
  {
    at: 7.2,
    bend: { x: 0.55, y: 0.5 },
    from: { x: 0.35, y: 0.6 },
    hold: 0.9,
    to: { x: -0.35, y: -1 },
  },
];

const APPROACH = 0.45;
const RESUME_AFTER = 3.5;
const READING_INTERVAL = 0.1;
const SETTLED_STRAIN = 0.0012;

const between = (a: number, b: number, t: number) => a + (b - a) * t;

const alongGesture = ({ from, bend, to }: Gesture, progress: number) => {
  const t = progress * progress * (3 - 2 * progress);

  return {
    x: between(between(from.x, bend.x, t), between(bend.x, to.x, t), t),
    y: between(between(from.y, bend.y, t), between(bend.y, to.y, t), t),
  };
};

export const createOrbEngine = (
  canvas: HTMLCanvasElement,
  initial: OrbSettings,
  events: OrbEngineEvents,
) => {
  const simulation = createOrbSimulation();
  const renderer = createOrbRenderer(canvas, simulation.height);
  let settings = initial;
  let frame = 0;
  let last = 0;
  let time = 0;
  let bob = 0;
  let unit = 1;
  let quality = 1;
  let frameCost = 16;
  let lastTuned = 0;
  let sinceInput = RESUME_AFTER;
  let tourTime = 0;
  let sinceReading = READING_INTERVAL;
  let phase: OrbPhase = "idle";
  let userPressed = false;
  let userInside = false;
  let ghostPressed = false;
  let probe: Point = { x: 0.3, y: 0.3 };

  const measure = () => {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    const density = Math.min(window.devicePixelRatio || 1, 2) * quality;
    unit = Math.max(Math.min(height / 4, width / 3.2), 1);
    renderer?.resize(
      Math.max(1, Math.round(width * density)),
      Math.max(1, Math.round(height * density)),
    );
  };

  const tuneQuality = (now: number, elapsed: number) => {
    frameCost += (Math.min(elapsed, 200) - frameCost) * 0.12;

    if (now - lastTuned < 800) {
      return;
    }

    if (frameCost > 42 && quality > 0.5) {
      quality = Math.max(0.5, quality * 0.8);
      lastTuned = now;
      measure();
    } else if (frameCost < 19 && quality < 1) {
      quality = Math.min(1, quality * 1.2);
      lastTuned = now;
      measure();
    }
  };

  const toSurface = (point: Point) => ({ x: point.x, y: point.y - bob });

  const showProbe = (visible: boolean, pressed: boolean) => {
    events.onProbe(probe.x * unit, -probe.y * unit, visible, pressed);
  };

  const letGo = () => {
    if (userPressed || ghostPressed) {
      simulation.release();
    }

    userPressed = false;
    ghostPressed = false;
  };

  const tour = (seconds: number) => {
    tourTime = (tourTime + seconds) % TOUR_LENGTH;

    const gesture = TOUR.find(
      ({ at, hold }) => tourTime > at - APPROACH && tourTime < at + hold + 0.25,
    );

    if (!gesture) {
      if (ghostPressed) {
        letGo();
      }

      showProbe(false, false);

      return;
    }

    const progress = Math.min(Math.max((tourTime - gesture.at) / gesture.hold, 0), 1);
    const pressing = tourTime >= gesture.at && progress < 1;
    probe = alongGesture(gesture, progress);

    if (pressing && !ghostPressed) {
      ghostPressed = true;
      simulation.press(toSurface(probe), settings.softness);
    } else if (pressing) {
      simulation.drag(toSurface(probe));
    } else if (ghostPressed) {
      letGo();
    }

    showProbe(true, pressing);
  };

  const currentPhase = (strain: number) => {
    if (userPressed) {
      return "contact";
    }

    if (ghostPressed) {
      return "probe";
    }

    if (strain > SETTLED_STRAIN) {
      return "settling";
    }

    return userInside && sinceInput < RESUME_AFTER ? "tracking" : "idle";
  };

  const publish = (reading: OrbReading) => {
    const next = currentPhase(reading.strain);

    if (next !== phase) {
      phase = next;
      events.onPhase(next);
    }

    if (sinceReading >= READING_INTERVAL) {
      sinceReading = 0;
      events.onReading(reading);
    }
  };

  const tick = (now: number) => {
    const elapsed = now - last;
    const seconds = Math.min(elapsed / 1000, 0.1);
    last = now;
    tuneQuality(now, elapsed);
    sinceReading += seconds;

    if (!userPressed) {
      sinceInput += seconds;
    }

    const touring = settings.autoPlay && !settings.calm && sinceInput >= RESUME_AFTER;

    if (touring) {
      simulation.hover(false);
      tour(seconds);
    } else if (ghostPressed) {
      letGo();
      showProbe(false, false);
    }

    const material = {
      ...settings,
      drift: settings.calm ? 0 : 1,
      viscosity: settings.calm ? Math.max(settings.viscosity, 0.9) : settings.viscosity,
    };

    if (!settings.calm) {
      time += seconds * settings.speed;
      bob = Math.sin(time * 1.5) * 0.05;
    }

    simulation.advance(seconds, material);
    const reading = simulation.read(material);
    const placed = { ...reading, offsetY: reading.offsetY + bob };
    renderer?.draw(placed, settings, time, (unit * canvas.width) / canvas.clientWidth);
    events.onBody(placed, unit);
    publish(reading);

    const resting = settings.calm && !userPressed && reading.strain < 1e-5;
    frame = resting && sinceInput > 1 ? 0 : requestAnimationFrame(tick);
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

  const observer = new ResizeObserver(() => {
    measure();
    wake();
  });

  const takeOver = () => {
    if (ghostPressed) {
      letGo();
    }

    sinceInput = 0;
    tourTime = 0;
    wake();
  };

  measure();
  observer.observe(canvas);
  document.addEventListener("visibilitychange", onVisibility);
  wake();

  return {
    supported: renderer !== null,

    configure(next: OrbSettings) {
      settings = next;
      wake();
    },

    moveTo(offsetX: number, offsetY: number) {
      takeOver();
      userInside = true;
      probe = { x: offsetX / unit, y: -offsetY / unit };
      simulation.drag(toSurface(probe));
      simulation.hover(!settings.calm);
      showProbe(true, userPressed);
    },

    nudge(dx: number, dy: number) {
      takeOver();
      userInside = true;
      const x = probe.x + dx;
      const y = probe.y + dy;
      const reach = Math.max(Math.hypot(x, y) / (userPressed ? 1.9 : 1.1), 1);
      probe = { x: x / reach, y: y / reach };
      simulation.drag(toSurface(probe));
      showProbe(true, userPressed);
    },

    press() {
      takeOver();

      if (userPressed || !isOnOrb(probe)) {
        return false;
      }

      userPressed = true;
      simulation.press(toSurface(probe), settings.softness);
      showProbe(true, true);

      return true;
    },

    release() {
      if (userPressed) {
        letGo();
        sinceInput = 0;
        showProbe(true, false);
      }
    },

    leave() {
      userInside = false;
      simulation.hover(false);
      showProbe(false, false);
    },

    dispose() {
      sleep();
      observer.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      renderer?.dispose();
    },
  };
};

export type OrbEngine = ReturnType<typeof createOrbEngine>;
