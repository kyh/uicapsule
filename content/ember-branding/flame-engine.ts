import { AIR_COLUMNS, AIR_ROWS, createAirField } from "./air-field";
import { flameFragment, flameVertex, sparkFragment, sparkVertex } from "./flame-shaders";
import { MARK_TEXTURE, markDistances } from "./mark-distance";
import { MAX_SPARKS, createSparkField } from "./spark-field";

export interface FlameSettings {
  /** Outer flame colour, as a six digit hex. */
  halo: string;
  /** White-hot centre colour, as a six digit hex. */
  core: string;
  /** Size of the fire, 1 is the resting blaze. */
  intensity: number;
  /** Whether the fire burns. When off it sinks to embers. */
  lit: boolean;
  /** SVG path on a 100 unit grid that the fire takes the form of. */
  mark: string | null;
  /** Highest device pixel ratio the fire is drawn at. */
  maxPixelRatio: number;
  /** How fast the flames climb. */
  rise: number;
  /** Sparks in the air. */
  sparks: number;
  /** Holds the fire still and only redraws it when its state changes. */
  still: boolean;
  /** Fineness of the flame's folds. */
  turbulence: number;
  /** How hard the pointer fans the flames. */
  wind: number;
}

export interface FlameReading {
  celsius: number;
  level: number;
}

const FLAME_UNIFORMS = [
  "uResolution",
  "uCenter",
  "uLean",
  "uZoom",
  "uTime",
  "uClimb",
  "uTurbulence",
  "uLevel",
  "uSmoke",
  "uMarkMix",
  "uMarkSize",
  "uFooting",
  "uFootingScale",
  "uHalo",
  "uCore",
  "uAir",
  "uMark",
] as const;

const SPARK_UNIFORMS = [
  "uResolution",
  "uCenter",
  "uZoom",
  "uPixelRatio",
  "uHalo",
  "uCore",
] as const;

const CATCH_SECONDS = 0.2;
const SLOW_FRAME = 0.026;
const SLOW_FRAMES = 24;
const MIN_QUALITY = 0.5;

const rgb = (hex: string) =>
  [1, 3, 5].map((start) => Number.parseInt(hex.slice(start, start + 2), 16) / 255);

const compile = (gl: WebGL2RenderingContext, vertex: string, fragment: string) => {
  const program = gl.createProgram();

  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type);

    if (shader) {
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
  }

  gl.linkProgram(program);

  return gl.getProgramParameter(program, gl.LINK_STATUS) === true ? program : null;
};

const locate = <Name extends string>(
  gl: WebGL2RenderingContext,
  program: WebGLProgram,
  names: readonly Name[],
) => {
  const found = new Map(names.map((name) => [name, gl.getUniformLocation(program, name)]));

  return (name: Name) => found.get(name) ?? null;
};

const createTexture = (gl: WebGL2RenderingContext) => {
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

  return texture;
};

const approach = (from: number, to: number, rate: number, seconds: number) => {
  const next = to + (from - to) * Math.exp(-rate * seconds);

  return Math.abs(next - to) < 0.002 ? to : next;
};

interface EngineOptions {
  canvas: HTMLCanvasElement;
  onReading: (reading: FlameReading) => void;
  settings: FlameSettings;
}

/** Returns null where WebGL2 is missing, so the caller can keep its painted fallback. */
export const createFlame = ({ canvas, onReading, settings: initial }: EngineOptions) => {
  const gl = canvas.getContext("webgl2", {
    alpha: false,
    antialias: false,
    depth: false,
    powerPreference: "low-power",
  });

  const flame = gl && compile(gl, flameVertex, flameFragment);
  const spark = gl && compile(gl, sparkVertex, sparkFragment);

  if (!gl || !flame || !spark) {
    return null;
  }

  const flameAt = locate(gl, flame, FLAME_UNIFORMS);
  const sparkAt = locate(gl, spark, SPARK_UNIFORMS);
  const air = createAirField();
  const embers = createSparkField();
  const airTexture = createTexture(gl);
  const markTexture = createTexture(gl);
  const emptyArray = gl.createVertexArray();
  const sparkArray = gl.createVertexArray();
  const sparkBuffer = gl.createBuffer();

  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, 1, 1, 0, gl.RED, gl.FLOAT, new Float32Array([1]));
  gl.bindVertexArray(sparkArray);
  gl.bindBuffer(gl.ARRAY_BUFFER, sparkBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, embers.buffer.byteLength, gl.DYNAMIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);

  let settings = initial;
  let halo = rgb(initial.halo);
  let core = rgb(initial.core);
  let shownMark: string | null = null;
  let frame = 0;
  let previous = 0;
  let running = false;
  let stale = false;
  let quality = 1;
  let slowFrames = 0;
  let width = 1;
  let height = 1;
  let time = 0;
  let climb = 0;
  let level = initial.lit ? 1 : 0;
  let flare = 0;
  let smoke = 0;
  let markMix = 0;
  let leanX = 0;
  let leanY = 0;
  let aimX = 0;
  let aimY = 0;
  let kindling = { left: 0, power: 0, x: 0, y: 0 };
  let bellows: { x: number; y: number } | null = null;

  const layout = () => {
    const aspect = width / height;
    const narrow = Math.min(1, Math.max(0, (1.15 - aspect) / 0.6));

    return {
      aspect,
      centerX: 0,
      centerY: narrow * 0.22,
      markSize: 0.66,
      zoom: 1 + narrow * 0.72,
    };
  };

  const toStage = (x: number, y: number) => ({ x: (x * 2 - 1) * layout().aspect, y: 1 - y * 2 });

  const resize = () => {
    const ratio = Math.min(window.devicePixelRatio || 1, settings.maxPixelRatio) * quality;
    width = Math.max(1, canvas.clientWidth);
    height = Math.max(1, canvas.clientHeight);
    const pixelsWide = Math.max(1, Math.round(width * ratio));
    const pixelsHigh = Math.max(1, Math.round(height * ratio));

    if (canvas.width !== pixelsWide || canvas.height !== pixelsHigh) {
      canvas.width = pixelsWide;
      canvas.height = pixelsHigh;
    }
  };

  const showMark = (mark: string) => {
    shownMark = mark;
    gl.bindTexture(gl.TEXTURE_2D, markTexture);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.R16F,
      MARK_TEXTURE,
      MARK_TEXTURE,
      0,
      gl.RED,
      gl.FLOAT,
      markDistances(mark),
    );
  };

  const advance = (seconds: number) => {
    const { aspect, centerX, centerY, zoom } = layout();
    const drift = settings.still ? 0 : seconds;
    time += drift;
    climb += drift * settings.rise * (0.16 + flare * 0.2);

    flare = approach(flare, 0, 1.5, seconds);

    if (kindling.left > 0) {
      const share = Math.min(seconds, kindling.left) / CATCH_SECONDS;
      const { power, x, y } = kindling;
      kindling.left -= seconds;
      flare = Math.min(1.4, flare + power * share);

      if (!settings.still) {
        air.push(
          { heat: 1.3 * power * share, pushX: 0, pushY: 0.34 * share, radius: 0.42, x, y },
          aspect,
        );
      }
    }

    const wanted = settings.lit ? settings.intensity : 0;
    const wasLevel = level;
    level = approach(level, wanted, settings.lit ? 2.6 : 1.5, seconds);

    const dying =
      settings.lit || settings.still ? 0 : Math.min(1, Math.max(0, (wasLevel - level) * 40));

    smoke = approach(smoke, dying, dying > smoke ? 3 : 0.55, seconds);

    const settled = shownMark === settings.mark;
    markMix = approach(
      markMix,
      settled && settings.mark !== null ? 1 : 0,
      settled ? 2.3 : 7,
      seconds,
    );

    if (!settled && markMix < 0.03 && settings.mark !== null) {
      showMark(settings.mark);
    }

    leanX = approach(leanX, aimX * 0.05 * settings.wind, 3, seconds);
    leanY = approach(leanY, aimY * 0.05 * settings.wind, 3, seconds);

    if (settings.still) {
      return;
    }

    if (bellows) {
      const pulse = 0.6 + 0.4 * Math.sin(time * 9);
      air.push(
        { heat: 2.6 * seconds * pulse, pushX: 0, pushY: 0.5 * seconds, radius: 0.34, ...bellows },
        aspect,
      );
    }

    air.step(seconds, aspect);
    embers.step({
      count: settings.sparks,
      level: Math.max(level, flare),
      origin: settings.mark === null ? -0.1 : 0,
      seconds,
      wind: (x, y) => air.sampleAt(x / zoom + centerX, y / zoom + centerY, aspect),
    });
  };

  const draw = () => {
    if (stale) {
      stale = false;
      resize();
    }

    const { centerX, centerY, markSize, zoom } = layout();
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.disable(gl.BLEND);
    gl.useProgram(flame);
    gl.bindVertexArray(emptyArray);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, markTexture);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, airTexture);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA16F,
      AIR_COLUMNS,
      AIR_ROWS,
      0,
      gl.RGBA,
      gl.FLOAT,
      air.read(),
    );
    gl.uniform1i(flameAt("uAir"), 0);
    gl.uniform1i(flameAt("uMark"), 1);
    gl.uniform2f(flameAt("uResolution"), canvas.width, canvas.height);
    gl.uniform2f(flameAt("uCenter"), centerX, centerY);
    gl.uniform2f(flameAt("uLean"), leanX, leanY);
    gl.uniform1f(flameAt("uZoom"), zoom);
    gl.uniform1f(flameAt("uTime"), time);
    gl.uniform1f(flameAt("uClimb"), climb);
    gl.uniform1f(flameAt("uTurbulence"), settings.turbulence);
    gl.uniform1f(flameAt("uLevel"), level + flare * 0.34);
    gl.uniform1f(flameAt("uSmoke"), smoke);
    gl.uniform1f(flameAt("uMarkMix"), markMix * markMix * (3 - 2 * markMix));
    gl.uniform1f(flameAt("uMarkSize"), markSize);
    gl.uniform1f(flameAt("uFooting"), 0.55);
    gl.uniform1f(flameAt("uFootingScale"), 1 / zoom);
    gl.uniform3fv(flameAt("uHalo"), halo);
    gl.uniform3fv(flameAt("uCore"), core);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    if (settings.still || settings.sparks === 0) {
      return;
    }

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.useProgram(spark);
    gl.bindVertexArray(sparkArray);
    gl.bindBuffer(gl.ARRAY_BUFFER, sparkBuffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, embers.buffer);
    gl.uniform2f(sparkAt("uResolution"), canvas.width, canvas.height);
    gl.uniform2f(sparkAt("uCenter"), centerX, centerY);
    gl.uniform1f(sparkAt("uZoom"), zoom);
    gl.uniform1f(sparkAt("uPixelRatio"), canvas.width / width);
    gl.uniform3fv(sparkAt("uHalo"), halo);
    gl.uniform3fv(sparkAt("uCore"), core);
    gl.drawArrays(gl.POINTS, 0, MAX_SPARKS);
  };

  const isSettled = () =>
    flare === 0 &&
    kindling.left <= 0 &&
    smoke === 0 &&
    level === (settings.lit ? settings.intensity : 0) &&
    markMix === (settings.mark === null ? 0 : 1) &&
    leanX === aimX * 0.05 * settings.wind &&
    (settings.mark === null || settings.mark === shownMark);

  const watchPace = (seconds: number) => {
    slowFrames = seconds > SLOW_FRAME ? slowFrames + 1 : Math.max(0, slowFrames - 1);

    if (slowFrames > SLOW_FRAMES && quality > MIN_QUALITY) {
      quality = Math.max(MIN_QUALITY, quality * 0.8);
      slowFrames = 0;
      stale = true;
    }
  };

  const tick = (now: number) => {
    const elapsed = previous ? (now - previous) / 1000 : 1 / 60;
    previous = now;
    advance(Math.min(elapsed, 0.1));
    draw();
    onReading({
      celsius:
        24 +
        1116 * Math.min(1.4, level + flare * 0.2) +
        (level < 0.9 ? 380 * markMix * (1 - Math.min(1, level)) : 0) +
        Math.max(0, air.heat()) * 2400 +
        Math.sin(time * 1.3) * 7 * level,
      level,
    });

    if (settings.still && isSettled()) {
      frame = 0;
      previous = 0;

      return;
    }

    watchPace(elapsed);
    frame = requestAnimationFrame(tick);
  };

  const wake = () => {
    if (running && frame === 0) {
      frame = requestAnimationFrame(tick);
    }
  };

  const sleep = () => {
    cancelAnimationFrame(frame);
    frame = 0;
    previous = 0;
  };

  resize();

  return {
    destroy: () => {
      running = false;
      sleep();
      gl.deleteProgram(flame);
      gl.deleteProgram(spark);
      gl.deleteTexture(airTexture);
      gl.deleteTexture(markTexture);
      gl.deleteBuffer(sparkBuffer);
      gl.deleteVertexArray(emptyArray);
      gl.deleteVertexArray(sparkArray);
    },
    fan: (x: number, y: number, moveX: number, moveY: number) => {
      const { aspect } = layout();
      const point = toStage(x, y);
      aimX = x * 2 - 1;
      aimY = 1 - y * 2;

      if (!settings.still) {
        const speed = Math.hypot(moveX * aspect, moveY);
        air.push(
          {
            ...point,
            heat: Math.min(0.3, speed * 1.6) * settings.wind,
            pushX: moveX * 2 * aspect * 0.9 * settings.wind,
            pushY: -moveY * 2 * 0.9 * settings.wind,
            radius: 0.3,
          },
          aspect,
        );
      }

      wake();
    },
    feed: (x: number, y: number, power: number) => {
      const { centerX, centerY, zoom } = layout();
      const point = toStage(x, y);
      kindling = { ...point, left: CATCH_SECONDS, power };

      if (!settings.still) {
        embers.burst(
          (point.x - centerX) * zoom,
          (point.y - centerY) * zoom,
          Math.round(settings.sparks * 0.55),
        );
      }

      wake();
    },
    press: (point: { x: number; y: number } | null) => {
      bellows = point && toStage(point.x, point.y);
      wake();
    },
    resize: () => {
      stale = true;
      wake();
    },
    run: (active: boolean) => {
      running = active;

      if (active) {
        wake();
      } else {
        sleep();
      }
    },
    set: (next: FlameSettings) => {
      const resized = next.maxPixelRatio !== settings.maxPixelRatio;
      settings = next;
      halo = rgb(next.halo);
      core = rgb(next.core);

      stale ||= resized;

      wake();
    },
  };
};

export type Flame = NonNullable<ReturnType<typeof createFlame>>;
