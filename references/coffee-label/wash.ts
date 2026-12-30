import type { Blot } from "./origins";

export const SHEET = { height: 600, width: 380 };

const BLOT_COUNT = 5;
const NOISE_SIZE = 256;
const REACH = 900;
const HURRY = 5;
const MAX_STEP = 0.2;
const MAX_PIXEL_RATIO = 2;

const VERTEX = `
attribute vec2 a_corner;
varying vec2 v_point;
void main() {
  v_point = vec2(a_corner.x * 0.5 + 0.5, 0.5 - a_corner.y * 0.5);
  gl_Position = vec4(a_corner, 0.0, 1.0);
}`;

const BAKE = `
precision highp float;
varying vec2 v_point;
uniform sampler2D u_noise;
uniform int u_page;

float noise(vec2 p) {
  vec2 cell = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return texture2D(u_noise, (cell + f + 0.5) / ${NOISE_SIZE}.0).r;
}

float fbm(vec2 p) {
  return noise(p) * 0.533 + noise(p * 2.03 + 11.7) * 0.267
    + noise(p * 4.01 + 5.3) * 0.133 + noise(p * 8.07 + 31.1) * 0.067;
}

vec2 shift(float index) {
  return vec2(index * 17.3, index * 9.1);
}

float ragged(vec2 p, float index) {
  float broad = fbm(p * 0.0155 + shift(index));
  float fine = fbm(p * 0.085 + shift(index) + 20.0);
  return broad * 0.81 + fine * 0.19;
}

float pooled(vec2 p, float index) {
  return fbm(p * 0.013 + shift(index) + 60.0);
}

float tooth(vec2 p) {
  return noise(p * 0.55) * 0.6 + noise(p * 1.2 + 40.0) * 0.4;
}

void main() {
  vec2 p = v_point * vec2(${SHEET.width}.0, ${SHEET.height}.0);

  if (u_page == 0) {
    gl_FragColor = vec4(ragged(p, 0.0), ragged(p, 1.0), ragged(p, 2.0), ragged(p, 3.0));
  } else if (u_page == 1) {
    gl_FragColor = vec4(pooled(p, 0.0), pooled(p, 1.0), pooled(p, 2.0), pooled(p, 3.0));
  } else if (u_page == 2) {
    float lag = fbm(p * 0.017 + 70.0) * 0.8 + fbm(p * 0.07 + 120.0) * 0.2;
    gl_FragColor = vec4(ragged(p, 4.0), pooled(p, 4.0), lag, tooth(p));
  } else {
    float relief = tooth(p) - tooth(p + 0.9);
    float torn = fbm(p * 0.05 + 90.0) * 0.72 + fbm(p * 0.22 + 33.0) * 0.28;
    gl_FragColor = vec4(relief * 0.5 + 0.5, fbm(p * 0.01 + 200.0), torn, 1.0);
  }
}`;

const PAINT = `
precision highp float;
varying vec2 v_point;
uniform sampler2D u_ragged;
uniform sampler2D u_pooled;
uniform sampler2D u_mixed;
uniform sampler2D u_sheet;
uniform vec4 u_boxA[${BLOT_COUNT}];
uniform vec4 u_boxB[${BLOT_COUNT}];
uniform vec4 u_inkA[${BLOT_COUNT}];
uniform vec4 u_inkB[${BLOT_COUNT}];
uniform float u_tipA[${BLOT_COUNT}];
uniform float u_tipB[${BLOT_COUNT}];
uniform vec2 u_drop;
uniform vec3 u_paper;
uniform float u_progress;
uniform float u_roughness;
uniform float u_pigment;
uniform float u_grain;

float blot(vec4 box, float tip, vec2 p) {
  vec2 q = (p - box.xy) / box.zw;
  float up = smoothstep(0.0, 1.0, -q.y);
  float field = mix(length(q), abs(q.x) + abs(q.y), tip * up);
  return (field - 1.0) * min(box.z, box.w);
}

void main() {
  vec2 size = vec2(${SHEET.width}.0, ${SHEET.height}.0);
  vec2 p = v_point * size;
  vec2 texel = vec2(v_point.x, 1.0 - v_point.y);
  vec4 ragged = texture2D(u_ragged, texel);
  vec4 pooled = texture2D(u_pooled, texel);
  vec4 mixed = texture2D(u_mixed, texel);
  vec4 fibre = texture2D(u_sheet, texel);
  float edges[${BLOT_COUNT}];
  float pools[${BLOT_COUNT}];
  edges[0] = ragged.r; edges[1] = ragged.g; edges[2] = ragged.b; edges[3] = ragged.a; edges[4] = mixed.r;
  pools[0] = pooled.r; pools[1] = pooled.g; pools[2] = pooled.b; pools[3] = pooled.a; pools[4] = mixed.g;

  float tooth = mixed.a;
  float relief = (fibre.r - 0.5) * 2.0;
  float wet = 1.0 - u_progress;
  float ahead = u_progress * ${REACH}.0 - 40.0 - distance(p, u_drop) - (mixed.b - 0.5) * 236.0;
  vec3 wash = vec3(1.0);

  for (int i = 0; i < ${BLOT_COUNT}; i++) {
    float turned = smoothstep(0.0, 90.0, ahead - float(i) * 12.0);
    float churn = 4.0 * turned * (1.0 - turned);
    float edge = mix(blot(u_boxA[i], u_tipA[i], p), blot(u_boxB[i], u_tipB[i], p), turned);
    edge += (edges[i] - 0.5) * 42.0 * u_roughness * (1.0 + churn * 1.3);

    float softness = 0.9 + churn * 16.0;
    float body = 1.0 - smoothstep(-softness, softness, edge);
    float rim = exp(-pow((edge + 3.5) / 4.0, 2.0)) * 0.3 * (1.0 - churn);
    vec4 ink = mix(u_inkA[i], u_inkB[i], turned);
    float load = ink.a * body * (0.72 + 0.62 * pools[i] + rim) * (1.0 + churn * 0.45);
    load *= 1.0 + (tooth - 0.5) * 0.7 * u_grain;
    wash *= mix(vec3(1.0), ink.rgb, clamp(load * u_pigment, 0.0, 1.0));
  }

  float front = exp(-pow((ahead - 10.0) / 22.0, 2.0)) * wet * wet;
  wash *= mix(vec3(1.0), u_inkB[2].rgb, clamp(front * 0.34 * u_pigment, 0.0, 1.0));

  float damp = smoothstep(0.0, 30.0, ahead) * (1.0 - smoothstep(60.0, 420.0, ahead)) * wet;
  vec3 sheet = u_paper * (1.0 - damp * 0.045);
  sheet *= 1.0 + relief * 0.3 * u_grain - (tooth - 0.5) * 0.045 * u_grain;
  sheet *= 0.985 + 0.03 * fibre.g;

  vec2 margin = min(p, size - p);
  float torn = min(margin.x, margin.y) - 5.0 + (fibre.b - 0.5) * 12.5;
  float alpha = smoothstep(-0.6, 0.6, torn);
  sheet *= 1.0 + 0.035 * exp(-pow((torn - 2.0) / 1.6, 2.0));

  gl_FragColor = vec4(min(sheet * wash, 1.0) * alpha, alpha);
}`;

export interface WashSettings {
  paper: string;
  roughness: number;
  pigment: number;
  grain: number;
  seed: number;
  /** Seconds one bleed takes to cross the sheet. */
  duration: number;
}

export interface Drop {
  x: number;
  y: number;
}

const parseHex = (hex: string) => {
  const digits = hex.replace("#", "");
  const full = digits.length === 3 ? digits.replaceAll(/./gu, "$&$&") : digits;

  return [0, 2, 4].map((start) => Number.parseInt(full.slice(start, start + 2), 16) / 255);
};

const seededNoise = (seed: number) => {
  let state = Math.trunc(seed * 7919 + 1) % 2_147_483_647;
  const pixels = new Uint8Array(NOISE_SIZE * NOISE_SIZE);

  for (let index = 0; index < pixels.length; index += 1) {
    state = (state * 48_271) % 2_147_483_647;
    pixels[index] = state % 256;
  }

  return pixels;
};

const DRY: Blot = { color: "#ffffff", rx: 4, ry: 4, strength: 0, tip: 0, x: 190, y: 260 };

const packBlots = (blots: readonly Blot[]) => {
  const filled = Array.from({ length: BLOT_COUNT }, (_, index) => blots[index] ?? DRY);

  return {
    boxes: filled.flatMap((blot) => [blot.x, blot.y, blot.rx, blot.ry]),
    inks: filled.flatMap((blot) => [...parseHex(blot.color), blot.strength]),
    tips: filled.map((blot) => blot.tip),
  };
};

const compile = (gl: WebGLRenderingContext, type: number, source: string) => {
  const shader = gl.createShader(type);

  if (shader) {
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
  }

  return shader;
};

const createProgram = (gl: WebGLRenderingContext, source: string) => {
  const program = gl.createProgram();
  const vertex = compile(gl, gl.VERTEX_SHADER, VERTEX);
  const fragment = compile(gl, gl.FRAGMENT_SHADER, source);

  if (!vertex || !fragment) {
    return null;
  }

  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.bindAttribLocation(program, 0, "a_corner");
  gl.linkProgram(program);

  return gl.getProgramParameter(program, gl.LINK_STATUS) === true ? program : null;
};

const PAGES = ["u_ragged", "u_pooled", "u_mixed", "u_sheet"];

const createPage = (gl: WebGLRenderingContext, unit: number) => {
  const texture = gl.createTexture();
  const buffer = gl.createFramebuffer();

  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

  return { buffer, texture, unit };
};

const easeBleed = (time: number) => 0.36 * time + 0.64 * time ** 2.6;

export const createWash = (canvas: HTMLCanvasElement) => {
  const gl = canvas.getContext("webgl", { antialias: false, premultipliedAlpha: true });
  const program = gl ? createProgram(gl, PAINT) : null;
  const baker = gl ? createProgram(gl, BAKE) : null;

  if (!gl || !program || !baker) {
    return null;
  }

  const locate = (name: string) => gl.getUniformLocation(program, name);

  const uniforms = {
    boxA: locate("u_boxA"),
    boxB: locate("u_boxB"),
    drop: locate("u_drop"),
    grain: locate("u_grain"),
    inkA: locate("u_inkA"),
    inkB: locate("u_inkB"),
    paper: locate("u_paper"),
    pigment: locate("u_pigment"),
    progress: locate("u_progress"),
    roughness: locate("u_roughness"),
    tipA: locate("u_tipA"),
    tipB: locate("u_tipB"),
  };

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

  const pages = PAGES.map((_, index) => createPage(gl, index + 1));
  const pageUniform = gl.getUniformLocation(baker, "u_page");

  gl.useProgram(program);

  for (const [index, name] of PAGES.entries()) {
    gl.uniform1i(locate(name), index + 1);
  }

  let frame = 0;
  let lastTime = 0;
  let time = 1;
  let duration = 1;
  let seed = Number.NaN;
  let queued: { blots: readonly Blot[]; drop: Drop } | null = null;

  const bake = () => {
    gl.useProgram(baker);

    for (const [index, page] of pages.entries()) {
      gl.activeTexture(gl.TEXTURE0 + page.unit);
      gl.bindTexture(gl.TEXTURE_2D, page.texture);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        canvas.width,
        canvas.height,
        0,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        null,
      );
      gl.bindFramebuffer(gl.FRAMEBUFFER, page.buffer);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, page.texture, 0);
      gl.uniform1i(pageUniform, index);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.useProgram(program);
  };

  const draw = () => {
    gl.uniform1f(uniforms.progress, easeBleed(time));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  const load = (side: "A" | "B", blots: readonly Blot[]) => {
    const packed = packBlots(blots);

    gl.uniform4fv(uniforms[`box${side}`], packed.boxes);
    gl.uniform4fv(uniforms[`ink${side}`], packed.inks);
    gl.uniform1fv(uniforms[`tip${side}`], packed.tips);
  };

  let current: readonly Blot[] = [];

  const begin = (blots: readonly Blot[], drop: Drop) => {
    load("A", current);
    load("B", blots);
    gl.uniform2f(uniforms.drop, drop.x, drop.y);
    current = blots;
    time = 0;
  };

  const step = (now: number) => {
    const elapsed = Math.min(MAX_STEP, (now - lastTime) / 1000);

    lastTime = now;
    time = Math.min(1, time + (elapsed / duration) * (queued ? HURRY : 1));

    if (time === 1 && queued) {
      begin(queued.blots, queued.drop);
      queued = null;
    }

    draw();
    frame = time < 1 ? requestAnimationFrame(step) : 0;
  };

  return {
    bleed: (blots: readonly Blot[], drop: Drop) => {
      if (blots === (queued?.blots ?? current)) {
        return;
      }

      if (frame) {
        queued = { blots, drop };

        return;
      }

      begin(blots, drop);
      lastTime = performance.now();
      frame = requestAnimationFrame(step);
    },
    configure: (settings: WashSettings) => {
      const [red = 1, green = 1, blue = 1] = parseHex(settings.paper);

      gl.uniform3f(uniforms.paper, red, green, blue);
      gl.uniform1f(uniforms.roughness, settings.roughness);
      gl.uniform1f(uniforms.pigment, settings.pigment);
      gl.uniform1f(uniforms.grain, settings.grain);
      ({ duration } = settings);

      if (seed !== settings.seed) {
        ({ seed } = settings);
        gl.activeTexture(gl.TEXTURE0);
        gl.texImage2D(
          gl.TEXTURE_2D,
          0,
          gl.LUMINANCE,
          NOISE_SIZE,
          NOISE_SIZE,
          0,
          gl.LUMINANCE,
          gl.UNSIGNED_BYTE,
          seededNoise(seed),
        );
        bake();
      }

      draw();
    },
    dispose: () => {
      cancelAnimationFrame(frame);
      frame = 0;
    },
    paint: (blots: readonly Blot[]) => {
      cancelAnimationFrame(frame);
      frame = 0;
      queued = null;
      current = blots;
      load("A", blots);
      load("B", blots);
      time = 1;
      draw();
    },
    resize: (width: number, height: number) => {
      const ratio = Math.min(MAX_PIXEL_RATIO, window.devicePixelRatio);

      canvas.width = Math.max(1, Math.round(width * ratio));
      canvas.height = Math.max(1, Math.round(height * ratio));
      gl.viewport(0, 0, canvas.width, canvas.height);
      bake();
      draw();
    },
  };
};

export type Wash = NonNullable<ReturnType<typeof createWash>>;
