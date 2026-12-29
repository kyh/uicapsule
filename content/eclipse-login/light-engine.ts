import { FRAGMENT, VERTEX } from "./light-shader";

const UNIFORMS = [
  "uAlarm",
  "uBase",
  "uBend",
  "uCenter",
  "uCharge",
  "uCore",
  "uEdge",
  "uFlash",
  "uFringe",
  "uGlow",
  "uLight",
  "uPointer",
  "uPortrait",
  "uPulse",
  "uRadius",
  "uResolution",
  "uRing",
  "uTime",
  "uWave",
  "uWidth",
] as const;

type UniformName = (typeof UNIFORMS)[number];

export type LightFrame = Record<Exclude<UniformName, "uResolution">, number[]>;

const compile = (gl: WebGL2RenderingContext, type: number, source: string) => {
  const shader = gl.createShader(type);

  if (shader) {
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
  }

  return shader;
};

const link = (gl: WebGL2RenderingContext) => {
  const vertex = compile(gl, gl.VERTEX_SHADER, VERTEX);
  const fragment = compile(gl, gl.FRAGMENT_SHADER, FRAGMENT);
  const program = gl.createProgram();

  if (!vertex || !fragment) {
    return null;
  }

  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.bindAttribLocation(program, 0, "position");
  gl.linkProgram(program);
  gl.deleteShader(vertex);
  gl.deleteShader(fragment);

  return gl.getProgramParameter(program, gl.LINK_STATUS) === true ? program : null;
};

export const createLight = (canvas: HTMLCanvasElement) => {
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false });
  const program = gl ? link(gl) : null;

  if (!gl || !program) {
    return null;
  }

  const buffer = gl.createBuffer();
  const locations = UNIFORMS.map((name) => ({ at: gl.getUniformLocation(program, name), name }));

  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.useProgram(program);

  return {
    dispose: () => {
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
    },
    draw: (frame: LightFrame) => {
      const values = { ...frame, uResolution: [canvas.width, canvas.height] };

      gl.viewport(0, 0, canvas.width, canvas.height);

      for (const { at, name } of locations) {
        const value = values[name];

        if (value.length === 1) {
          gl.uniform1fv(at, value);
        } else if (value.length === 2) {
          gl.uniform2fv(at, value);
        } else {
          gl.uniform3fv(at, value);
        }
      }

      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
};
