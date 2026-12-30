import { createCapsuleRenderer, RIPPLE_SLOTS } from "./capsule-renderer";

export type CapsuleStatus = "idle" | "running" | "done";

export interface CapsuleLook {
  tint: string;
  caustics: number;
  refraction: number;
  speed: number;
  rippleStrength: number;
  bounce: number;
  calm: boolean;
}

export interface LabelPose {
  x: number;
  y: number;
  scale: number;
}

interface CapsuleMount {
  canvas: HTMLCanvasElement;
  onLabel: (pose: LabelPose) => void;
}

interface Ripple {
  x: number;
  y: number;
  age: number;
  strength: number;
}

const WORLD = 1.94;
const REST_LIGHT = 0.93;
const RIPPLE_SPEED = 2.3;
const RIPPLE_LIFE = 3.4;
const ORBIT_SECONDS = 1.5;
const MAX_DENSITY = 1.5;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

const approach = (from: number, to: number, rate: number, seconds: number) =>
  to + (from - to) * Math.exp(-rate * seconds);

const parseTint = (hex: string) => {
  const digits = hex.replace("#", "");
  const full = digits.length === 3 ? digits.replaceAll(/./gu, "$&$&") : digits;

  const channel = (start: number) => {
    const value = Number.parseInt(full.slice(start, start + 2), 16);

    return Number.isNaN(value) ? 0.5 : value / 255;
  };

  return [channel(0), channel(2), channel(4)] as const;
};

const DEFAULT_LOOK = {
  bounce: 0.7,
  calm: false,
  caustics: 1,
  refraction: 1,
  rippleStrength: 1,
  speed: 1,
  tint: "#6699e6",
} as const satisfies CapsuleLook;

export const createCapsuleEngine = () => {
  const ripples: Ripple[] = [];
  const rippleData = new Float32Array(RIPPLE_SLOTS * 4);
  const pointer = { x: 0, y: 0 };
  const target = { x: 0, y: 0 };
  const box = { height: 1, width: 1, x: 0, y: 0 };
  let look: CapsuleLook = DEFAULT_LOOK;
  let tint = parseTint(DEFAULT_LOOK.tint);
  let mounted: CapsuleMount | null = null;
  let renderer: ReturnType<typeof createCapsuleRenderer> = null;
  let button: HTMLElement | null = null;
  let status: CapsuleStatus = "idle";
  let duration: number | null = null;
  let elapsed = 0;
  let frame = 0;
  let last = 0;
  let time = 4;
  let quality = 1;
  let frameCost = 16;
  let lastTuned = 0;
  let pressed = false;
  let hovering = false;
  let squash = 0;
  let squashVelocity = 0;
  let hover = 0;
  let lit = 0;
  let light = REST_LIGHT;
  let lightTarget = REST_LIGHT;

  const radius = () => Math.max(box.height / 2, 1);

  const measure = () => {
    if (mounted === null) {
      return;
    }

    const { canvas } = mounted;
    const density = Math.min(window.devicePixelRatio || 1, MAX_DENSITY) * quality;
    renderer?.resize(
      Math.max(1, Math.round(canvas.clientWidth * density)),
      Math.max(1, Math.round(canvas.clientHeight * density)),
    );

    if (button !== null) {
      const field = canvas.getBoundingClientRect();
      const rect = button.getBoundingClientRect();
      const zoom = field.width / Math.max(canvas.clientWidth, 1);
      box.width = rect.width / zoom;
      box.height = rect.height / zoom;
      box.x = (rect.left - field.left) / zoom + box.width / 2;
      box.y = (rect.top - field.top) / zoom + box.height / 2;
    }
  };

  const tuneQuality = (now: number, cost: number) => {
    frameCost += (Math.min(cost, 200) - frameCost) * 0.12;

    if (now - lastTuned < 800) {
      return;
    }

    if (frameCost > 42 && quality > 0.4) {
      quality = Math.max(0.4, quality * 0.8);
      lastTuned = now;
      measure();
    } else if (frameCost < 19 && quality < 1) {
      quality = Math.min(1, quality * 1.2);
      lastTuned = now;
      measure();
    }
  };

  const stepRipples = (seconds: number) => {
    for (const ripple of ripples) {
      ripple.age += seconds;
    }

    while (ripples[0] !== undefined && ripples[0].age > RIPPLE_LIFE) {
      ripples.shift();
    }

    rippleData.fill(0);

    for (const [index, { x, y, age, strength }] of ripples.entries()) {
      const fade = Math.min(age * 12, 1) * Math.exp(-age * 1.1) * (1 - age / RIPPLE_LIFE);
      rippleData.set([x, y, age * RIPPLE_SPEED, strength * fade], index * 4);
    }
  };

  const stepPress = (seconds: number) => {
    const steps = 4;
    const slice = seconds / steps;
    const damping = look.calm ? 46 : 34 - look.bounce * 26;

    for (let step = 0; step < steps; step += 1) {
      const pull = ((pressed ? 1 : 0) - squash) * 520;
      squashVelocity += (pull - squashVelocity * damping) * slice;
      squash += squashVelocity * slice;
    }
  };

  const stepLight = (seconds: number) => {
    const drift = look.calm ? 0 : Math.sin(time * 0.5) * 0.16;
    const goal = lightTarget + drift;
    const turn = Math.atan2(Math.sin(goal - light), Math.cos(goal - light));
    light += turn * (1 - Math.exp(-6 * seconds));
    pointer.x = approach(pointer.x, target.x, 9, seconds);
    pointer.y = approach(pointer.y, target.y, 9, seconds);
    hover = approach(hover, hovering ? 1 : 0, 6, seconds);
  };

  const arc = () => {
    if (status !== "running") {
      return { head: 0, tail: 0 };
    }

    if (duration === null) {
      const turn = elapsed / ORBIT_SECONDS;

      return { head: turn % 1, tail: Math.min(turn, 0.34) };
    }

    const progress = clamp(elapsed / duration, 0.0001, 0.9999);

    return { head: progress, tail: progress };
  };

  const draw = (canvas: HTMLCanvasElement) => {
    const density = canvas.width / Math.max(canvas.clientWidth, 1);
    const { head, tail } = arc();
    renderer?.draw({
      arcHead: head,
      arcTail: tail,
      caustics: look.caustics,
      centerX: box.x * density,
      centerY: canvas.height - box.y * density,
      hover: look.calm ? 0 : hover,
      length: Math.max(box.width / box.height, 1),
      lightX: Math.cos(light),
      lightY: Math.sin(light),
      lit,
      pointerX: pointer.x,
      pointerY: pointer.y,
      press: clamp(squash, -0.3, 1.2),
      radius: radius() * density,
      refraction: look.refraction,
      ripples: rippleData,
      squash,
      time,
      tint,
    });
  };

  const isResting = () =>
    look.calm &&
    status !== "running" &&
    ripples.length === 0 &&
    Math.abs(squash - (pressed ? 1 : 0)) + Math.abs(squashVelocity) < 0.002 &&
    Math.abs(lit - (status === "done" ? 0.3 : 0)) < 0.002 &&
    Math.abs(Math.sin(light - lightTarget)) < 0.002;

  const tick = (now: number) => {
    if (mounted === null) {
      return;
    }

    const cost = now - last;
    const seconds = Math.min(cost / 1000, 0.05);
    last = now;
    elapsed += Math.min(cost / 1000, 0.25);
    time += look.calm ? 0 : seconds * look.speed * (status === "running" ? 2.4 : 1);
    lit = approach(lit, status === "done" ? 0.3 : 0, status === "done" ? 1.8 : 4, seconds);
    tuneQuality(now, cost);
    stepRipples(seconds);
    stepPress(seconds);
    stepLight(seconds);
    draw(mounted.canvas);

    const sway = look.calm ? 0 : hover * radius() * 0.05;
    mounted.onLabel({
      scale: 1 - squash * 0.07,
      x: clamp(pointer.x, -2, 2) * sway,
      y: -clamp(pointer.y, -1, 1) * sway,
    });
    frame = isResting() ? 0 : requestAnimationFrame(tick);
  };

  const wake = () => {
    if (frame === 0 && mounted !== null && !document.hidden) {
      last = performance.now();
      frame = requestAnimationFrame(tick);
    }
  };

  const sleep = () => {
    cancelAnimationFrame(frame);
    frame = 0;
  };

  const refresh = () => {
    measure();
    wake();
  };

  const onVisibility = () => {
    if (document.hidden) {
      sleep();
    } else {
      wake();
    }
  };

  const ripple = (x: number, y: number, strength: number) => {
    if (look.calm || look.rippleStrength === 0) {
      return;
    }

    if (ripples.length === RIPPLE_SLOTS) {
      ripples.shift();
    }

    ripples.push({ age: 0, strength: strength * look.rippleStrength, x: x / WORLD, y: y / WORLD });
  };

  return {
    configure(next: CapsuleLook) {
      look = next;
      tint = parseTint(next.tint);
      wake();
    },

    attach(element: HTMLElement) {
      button = element;

      const observer = new ResizeObserver(() => {
        measure();
        wake();
      });

      observer.observe(element);

      return () => {
        observer.disconnect();
        button = null;
      };
    },

    mount(next: CapsuleMount) {
      mounted = next;
      renderer = createCapsuleRenderer(next.canvas);

      const observer = new ResizeObserver(refresh);
      observer.observe(next.canvas);
      document.addEventListener("visibilitychange", onVisibility);
      refresh();

      return {
        supported: renderer !== null,
        unmount: () => {
          sleep();
          observer.disconnect();
          document.removeEventListener("visibilitychange", onVisibility);
          renderer?.dispose();
          renderer = null;
          mounted = null;
        },
      };
    },

    aimAt(clientX: number, clientY: number) {
      if (mounted === null) {
        return;
      }

      const field = mounted.canvas.getBoundingClientRect();
      const zoom = field.width / Math.max(mounted.canvas.clientWidth, 1);
      target.x = ((clientX - field.left) / zoom - box.x) / radius();
      target.y = (box.y - (clientY - field.top) / zoom) / radius();
      const overshoot = Math.max(Math.abs(target.x) - box.width / box.height + 1, 0);
      hovering = Math.hypot(overshoot, target.y) < 1;
      lightTarget =
        Math.hypot(target.x, target.y) > 0.6 ? Math.atan2(target.y, target.x) : lightTarget;
      wake();
    },

    aim(x: number, y: number) {
      target.x = x;
      target.y = y;
      lightTarget = Math.atan2(y, x);
      wake();
    },

    rest() {
      lightTarget = REST_LIGHT;
      hovering = false;
      wake();
    },

    setHover(active: boolean) {
      hovering = active;
      wake();
    },

    press() {
      pressed = true;
      wake();
    },

    release() {
      pressed = false;
      wake();
    },

    setStatus(next: CapsuleStatus, seconds: number | null, atPointer: boolean) {
      if (next === status) {
        return;
      }

      status = next;
      duration = seconds;
      elapsed = 0;

      if (next === "running") {
        squashVelocity -= 5;
        ripple(atPointer ? clamp(target.x, -4, 4) : 0, atPointer ? clamp(target.y, -1, 1) : 0, 1);
      } else if (next === "done") {
        lit = 1;
        ripple(0, 0, 1.3);
      }

      wake();
    },
  };
};

export type CapsuleEngine = ReturnType<typeof createCapsuleEngine>;
