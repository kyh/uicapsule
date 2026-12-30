import type { DeskOutput } from "./desk-output";
import { HEADS, gelAt } from "./look";
import { rigFragment, rigVertex } from "./rig-shader";

const SLOW_FRAME = 0.026;
const SLOW_FRAMES = 14;
const MIN_QUALITY = 0.4;

const UNIFORMS = [
  "uSize",
  "uRatio",
  "uTime",
  "uHouse",
  "uHaze",
  "uRadius",
  "uBeams",
  "uGels",
] as const;

const compile = (gl: WebGL2RenderingContext) => {
  const program = gl.createProgram();

  for (const [type, source] of [
    [gl.VERTEX_SHADER, rigVertex],
    [gl.FRAGMENT_SHADER, rigFragment],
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

const mix = (from: number, to: number, amount: number) => from + (to - from) * amount;

const pitchFor = (width: number) => Math.min(width * 0.112, 140);

export interface HeadState {
  /** Channels from 0 to 1. */
  gel: readonly [number, number, number];
  color: string;
  level: number;
  tilt: number;
}

export interface RigFrame {
  haze: number;
  /** Height in pixels of the wall the beams play on. */
  stage: number;
  swing: number;
  time: number;
}

export const createRigRenderer = (canvas: HTMLCanvasElement, maxPixelRatio: number) => {
  const gl = canvas.getContext("webgl2", {
    alpha: false,
    antialias: false,
    depth: false,
    powerPreference: "low-power",
  });

  const program = gl && compile(gl);
  const beams = new Float32Array(HEADS * 4);
  const gels = new Float32Array(HEADS * 4);
  const spots = new Map<string, WebGLUniformLocation | null>();
  const empty = gl?.createVertexArray() ?? null;
  let width = 1;
  let height = 1;
  let ratio = 1;
  let quality = 1;
  let slowFrames = 0;

  if (gl && program) {
    for (const name of UNIFORMS) {
      spots.set(name, gl.getUniformLocation(program, name));
    }
  }

  const spot = (name: (typeof UNIFORMS)[number]) => spots.get(name) ?? null;

  const measure = () => {
    width = Math.max(1, canvas.clientWidth);
    height = Math.max(1, canvas.clientHeight);
    ratio = Math.min(window.devicePixelRatio || 1, maxPixelRatio) * quality;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
  };

  const aim = (output: DeskOutput, { stage, swing }: RigFrame) => {
    const pitch = pitchFor(width);
    const lampY = width < 768 ? 56 : 74;
    const dim = output.master.get() * output.blackout.get();
    const pan = (output.pan.get() - 0.5) * pitch * 6;
    const fx = output.fx.get();
    const markY = mix(stage + 24, lampY + stage * 0.2, output.tilt.get());

    return Array.from({ length: HEADS }, (_, head) => {
      const lampX = width / 2 + (head - (HEADS - 1) / 2) * pitch;
      const markX = lampX + pan + Math.sin(swing + head * 0.62) * fx * pitch * 1.5;
      const reachY = markY + Math.sin(swing * 1.3 + head * 0.95) * fx * stage * 0.16;
      const held = output.latches[head]?.get() ?? 0;
      const level = Math.max(output.levels[head]?.get() ?? 0, held) * dim;
      const gel = gelAt(output.gels[head]?.get() ?? 0);
      const y = Math.max(reachY, lampY + 40);
      beams.set([lampX, lampY, markX, y], head * 4);
      gels.set([...gel, level], head * 4);

      const state: HeadState = {
        gel,
        color: `rgb(${gel.map((channel) => Math.round(channel * 255)).join(" ")})`,
        level,
        tilt: Math.atan2(lampX - markX, y - lampY),
      };

      return state;
    });
  };

  measure();

  return {
    destroy: () => {
      if (gl) {
        gl.deleteProgram(program);
        gl.deleteVertexArray(empty);
      }
    },
    draw: (output: DeskOutput, frame: RigFrame) => {
      const heads = aim(output, frame);

      if (gl && program) {
        const scale = Math.min(Math.max(width / 1280, 0.42), 1.1);
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.useProgram(program);
        gl.bindVertexArray(empty);
        gl.uniform2f(spot("uSize"), width, height);
        gl.uniform1f(spot("uRatio"), ratio);
        gl.uniform1f(spot("uTime"), frame.time);
        gl.uniform1f(spot("uHouse"), output.house.get());
        gl.uniform1f(spot("uHaze"), frame.haze);
        gl.uniform1f(spot("uRadius"), mix(26, 120, output.zoom.get()) * scale);
        gl.uniform4fv(spot("uBeams"), beams);
        gl.uniform4fv(spot("uGels"), gels);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }

      return heads;
    },
    measure,
    pace: (seconds: number) => {
      slowFrames = seconds > SLOW_FRAME ? slowFrames + 1 : Math.max(0, slowFrames - 1);

      if (slowFrames <= SLOW_FRAMES || quality <= MIN_QUALITY) {
        return false;
      }

      quality = Math.max(MIN_QUALITY, quality * 0.75);
      slowFrames = 0;

      return true;
    },
  };
};

export type RigRenderer = ReturnType<typeof createRigRenderer>;
