import { FRAGMENT, MARKS, VERTEX } from "./globe-shader";
import type { Landform, LandingSite } from "./sites";
import {
  add,
  between,
  conjugate,
  dot,
  fromRotation,
  length,
  multiply,
  normalize,
  rotate,
  scale,
  toMatrix,
} from "./vector";
import type { Quaternion, Vector } from "./vector";

export interface GlobeColors {
  forest: string;
  ink: string;
  paper: string;
  rust: string;
}

export interface GlobeTuning extends GlobeColors {
  /** How much of the surface is printed, −0.4–0.4. */
  density: number;
  /** Radians per second the resting globe turns about the star. */
  drift: number;
  /** How quickly a thrown globe slows. */
  friction: number;
  /** Seconds it takes to settle on a site. */
  homing: number;
  landmarks: boolean;
  /** Pattern size; higher prints finer blots. */
  grain: number;
  reduced: boolean;
  /** 0 bare rock to 1 grown over. */
  terraform: number;
}

export interface GlobeEvents {
  /** The globe has left its site, by hand or on its way to another. */
  onDepart: () => void;
  onFrame: (view: GlobeView) => void;
  onLand: (index: number) => void;
  /** A throw has run down far enough to say where it will stop. */
  onPick: (index: number) => void;
}

export interface GlobeView {
  latitude: number;
  longitude: number;
  marks: { front: boolean; x: number; y: number }[];
  star: { spin: number; x: number; y: number };
}

/** Canvas width over globe width, leaving room for the edge. */
export const REACH = 1.02;

const DISTANCE = 12 / 3.5;
const TANGENT = 1 / Math.sqrt(DISTANCE * DISTANCE - 1);
const KINDS: Record<Landform, number> = { basin: 4, canyon: 0, crater: 3, plain: 2, shield: 1 };
const MAX_STEP = 1 / 15;
const SUBSTEP = 1 / 120;
const CATCH_SPEED = 0.7;

const radians = (degrees: number) => (degrees * Math.PI) / 180;

const directionOf = ({ latitude, longitude }: Pick<LandingSite, "latitude" | "longitude">) => {
  const [phi, lambda] = [radians(latitude), radians(longitude)];

  return [
    Math.cos(phi) * Math.sin(lambda),
    Math.sin(phi),
    Math.cos(phi) * Math.cos(lambda),
  ] satisfies Vector;
};

const project = (v: Vector) => {
  const depth = (DISTANCE - v[2]) * TANGENT;

  return { front: v[2] > 1 / DISTANCE + 0.04, x: v[0] / depth, y: -v[1] / depth };
};

const unproject = (x: number, y: number) => {
  const shrink = Math.min(1, 0.995 / Math.max(Math.hypot(x, y), 1e-6));
  const ray = normalize([x * shrink * TANGENT, -y * shrink * TANGENT, -1]);
  const along = -DISTANCE * ray[2];
  const near = along - Math.sqrt(Math.max(along * along - DISTANCE * DISTANCE + 1, 0));

  return normalize([ray[0] * near, ray[1] * near, DISTANCE + ray[2] * near]);
};

const channels = (hex: string) => {
  const digits = hex.length === 4 ? hex.replaceAll(/[^#]/gu, "$&$&") : hex;

  return [1, 3, 5].map((at) => Number.parseInt(digits.slice(at, at + 2), 16) / 255);
};

const compile = (gl: WebGLRenderingContext, kind: number, source: string) => {
  const shader = gl.createShader(kind);

  if (shader) {
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
  }

  return shader;
};

const createPrinter = (canvas: HTMLCanvasElement) => {
  const gl = canvas.getContext("webgl", { antialias: false, premultipliedAlpha: true });
  const program = gl?.createProgram();

  if (!gl || !program) {
    return null;
  }

  gl.getExtension("OES_standard_derivatives");

  const vertex = compile(gl, gl.VERTEX_SHADER, VERTEX);
  const fragment = compile(gl, gl.FRAGMENT_SHADER, FRAGMENT);

  if (!vertex || !fragment) {
    return null;
  }

  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);

  const corner = gl.getAttribLocation(program, "corner");

  gl.enableVertexAttribArray(corner);
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);

  const places = new Map<string, WebGLUniformLocation | null>();

  const place = (name: string) => {
    const known = places.get(name);

    if (known !== undefined) {
      return known;
    }

    const found = gl.getUniformLocation(program, name);

    places.set(name, found);

    return found;
  };

  return { gl, place };
};

export const createGlobe = (
  canvas: HTMLCanvasElement,
  sites: LandingSite[],
  needleAt: { x: number; y: number },
  events: GlobeEvents,
) => {
  const printer = createPrinter(canvas);
  const directions = sites.map(directionOf);
  const needle = unproject(needleAt.x, needleAt.y);

  const upright = (index: number) => {
    const level = fromRotation([0, -radians(sites[index]?.longitude ?? 0), 0]);
    const facing = rotate(level, directions[index] ?? [0, 0, 1]);

    return multiply(fromRotation(between(facing, needle)), level);
  };

  const print = upright(0);
  let tuning: GlobeTuning | null = null;
  let pose: Quaternion = print;
  let spin: Vector = [0, 0, 0];
  let target = 0;
  let mode: "rest" | "fly" | "free" | "held" = "rest";
  let landed = true;
  let ramp = 0;
  let anchor: Vector = [0, 0, 1];
  let finger: Vector = [0, 0, 1];
  let lean = { x: 0, y: 0 };
  let leanGoal = { x: 0, y: 0 };
  let green = 0;
  let turned = 0;
  let frame = 0;
  let last = 0;

  const leaning = () => fromRotation([lean.y, lean.x, 0]);

  const draw = (view: Quaternion) => {
    if (!printer || !tuning) {
      return;
    }

    const { gl, place } = printer;
    const marks = sites.slice(0, MARKS);

    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform1f(place("reach"), REACH);
    gl.uniform1f(place("distance3"), DISTANCE);
    gl.uniform1f(place("scale"), tuning.grain);
    gl.uniform1f(place("density"), tuning.density);
    gl.uniform1f(place("green"), green);
    gl.uniform1f(place("marksOn"), tuning.landmarks ? 1 : 0);
    gl.uniform1f(place("cell"), Math.max(1, canvas.width / Math.max(1, canvas.clientWidth)));
    gl.uniform3fv(place("paper"), channels(tuning.paper));
    gl.uniform3fv(place("rust"), channels(tuning.rust));
    gl.uniform3fv(place("forest"), channels(tuning.forest));
    gl.uniform3fv(place("ink"), channels(tuning.ink));
    gl.uniform3fv(place("pole"), rotate(print, [0, 1, 0]));
    gl.uniformMatrix3fv(place("surface"), false, toMatrix(multiply(print, conjugate(view))));
    gl.uniform4fv(
      place("marks"),
      Array.from({ length: MARKS }, (_, index) => {
        const site = marks[index];
        const at = rotate(print, directions[index] ?? [0, 1, 0]);

        return [...at, Math.sin(radians(site?.extent ?? 0.001))];
      }).flat(),
    );
    gl.uniform1fv(
      place("kinds"),
      Array.from({ length: MARKS }, (_, index) => KINDS[marks[index]?.landform ?? "plain"]),
    );
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  const report = (view: Quaternion) => {
    const under = rotate(conjugate(pose), needle);
    const star = project(rotate(leaning(), needle));

    events.onFrame({
      latitude: (Math.asin(Math.min(1, Math.max(-1, under[1]))) * 180) / Math.PI,
      longitude: ((Math.atan2(under[0], under[2]) * 180) / Math.PI + 360) % 360,
      marks: directions.map((direction) => project(rotate(view, direction))),
      star: { spin: turned, x: star.x, y: star.y },
    });
  };

  const paint = () => {
    const view = multiply(leaning(), pose);

    draw(view);
    report(view);
  };

  const nearest = (from: Quaternion) => {
    const scores = directions.map((direction) => dot(rotate(from, direction), needle));

    return scores.indexOf(Math.max(...scores));
  };

  const depart = () => {
    if (landed) {
      landed = false;
      events.onDepart();
    }
  };

  const land = () => {
    if (!landed) {
      landed = true;
      events.onLand(target);
    }
  };

  const stepHeld = (dt: number) => {
    const turn = scale(between(rotate(pose, anchor), finger), 1 - Math.exp(-dt * 30));

    pose = multiply(fromRotation(turn), pose);
  };

  const stepFree = (dt: number, friction: number) => {
    pose = multiply(fromRotation(scale(spin, dt)), pose);
    spin = scale(spin, Math.exp(-dt * friction));

    if (length(spin) < CATCH_SPEED) {
      target = nearest(multiply(fromRotation(scale(spin, 0.6 / friction)), pose));
      mode = "fly";
      ramp = 0.25;
      events.onPick(target);
    }
  };

  const stepFly = (dt: number, homing: number) => {
    const miss = between(rotate(pose, directions[target] ?? needle), needle);
    const omega = 5.2 / homing;

    ramp = Math.min(1, ramp + (dt / homing) * 1.7);
    spin = add(spin, scale(miss, omega * omega * ramp * ramp * dt));
    spin = scale(spin, Math.exp(-2 * omega * dt));
    pose = multiply(fromRotation(scale(spin, dt)), pose);

    if (length(miss) < 0.03) {
      land();
    }

    if (length(miss) < 0.0006 && length(spin) < 0.004) {
      mode = "rest";
      spin = [0, 0, 0];
    }
  };

  const step = (dt: number, settings: GlobeTuning) => {
    if (mode === "held") {
      stepHeld(dt);
    } else if (mode === "free") {
      stepFree(dt, settings.friction);
    } else if (mode === "fly") {
      stepFly(dt, settings.homing);
    }

    if (mode !== "held" && settings.drift !== 0 && !settings.reduced) {
      pose = multiply(fromRotation(scale(needle, settings.drift * dt)), pose);
    }

    const ease = 1 - Math.exp(-dt * 5);

    lean = { x: lean.x + (leanGoal.x - lean.x) * ease, y: lean.y + (leanGoal.y - lean.y) * ease };
    green += (settings.terraform - green) * (settings.reduced ? 1 : 1 - Math.exp(-dt * 2.4));
    turned += (dot(spin, needle) + length(spin) * 1.4) * dt;
  };

  const calm = (settings: GlobeTuning) =>
    mode === "rest" &&
    (settings.drift === 0 || settings.reduced) &&
    Math.abs(leanGoal.x - lean.x) + Math.abs(leanGoal.y - lean.y) < 0.0004 &&
    Math.abs(settings.terraform - green) < 0.002;

  const loop = (now: number) => {
    if (!tuning) {
      return;
    }

    const dt = Math.min(MAX_STEP, Math.max(0.001, (now - last) / 1000));
    const substeps = Math.ceil(dt / SUBSTEP);

    last = now;

    for (let index = 0; index < substeps; index += 1) {
      step(dt / substeps, tuning);
    }

    paint();
    frame = calm(tuning) || document.hidden ? 0 : requestAnimationFrame(loop);
  };

  const wake = () => {
    if (frame === 0 && !document.hidden) {
      last = performance.now();
      frame = requestAnimationFrame(loop);
    }
  };

  return {
    configure: (next: GlobeTuning) => {
      tuning = next;
      paint();
      wake();
    },
    fly: (index: number) => {
      if (index === target && mode !== "held" && mode !== "free") {
        return;
      }

      target = index;
      depart();

      if (tuning?.reduced === true) {
        pose = upright(index);
        spin = [0, 0, 0];
        mode = "rest";
        land();
      } else {
        mode = "fly";
        ramp = 0.12;
      }

      wake();
    },
    grab: (x: number, y: number) => {
      finger = unproject(x, y);
      anchor = rotate(conjugate(pose), finger);
      mode = "held";
      leanGoal = { x: 0, y: 0 };
      spin = [0, 0, 0];
      depart();
      wake();
    },
    lean: (x: number, y: number) => {
      if (tuning?.reduced !== true && mode !== "held") {
        leanGoal = { x, y };
        wake();
      }
    },
    pull: (x: number, y: number, seconds: number) => {
      const reached = unproject(x, y);
      const heft = 1 - Math.exp(-seconds / 0.04);

      spin = add(
        scale(spin, 1 - heft),
        scale(between(finger, reached), heft / Math.max(seconds, 0.001)),
      );
      finger = reached;
    },
    release: (still: boolean) => {
      if (mode !== "held") {
        return;
      }

      if (tuning?.reduced === true) {
        target = nearest(pose);
        pose = multiply(
          fromRotation(between(rotate(pose, directions[target] ?? needle), needle)),
          pose,
        );
        spin = [0, 0, 0];
        mode = "rest";
        events.onPick(target);
        land();
      } else {
        spin = still ? [0, 0, 0] : scale(spin, Math.min(1, 9 / Math.max(length(spin), 0.001)));
        mode = "free";
      }

      wake();
    },
    resize: () => {
      const density = Math.min(2, window.devicePixelRatio);

      canvas.width = Math.round(canvas.clientWidth * density);
      canvas.height = Math.round(canvas.clientHeight * density);
      paint();
    },
    stop: () => {
      cancelAnimationFrame(frame);
      frame = 0;
    },
    wake,
  };
};

export type GlobeEngine = ReturnType<typeof createGlobe>;
