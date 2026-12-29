import { useEffect, useRef } from "react";
import { useAnimationFrame, useInView, useReducedMotion } from "motion/react";
import type { MotionValue } from "motion/react";

import { lightAt } from "./sky";
import type { Sky } from "./sky";

const noop = () => null;

const MAX_PIXEL_RATIO = 2;
const FULL_SPLIT_VELOCITY = 26;

const VERTEX = `
attribute vec2 position;
varying vec2 uv;
void main() {
  uv = vec2(position.x * 0.5 + 0.5, 0.5 - position.y * 0.5);
  gl_Position = vec4(position, 0.0, 1.0);
}`;

const FRAGMENT = `
precision highp float;
varying vec2 uv;
uniform vec2 light;
uniform float tilt;
uniform float aspect;
uniform float reach;
uniform float split;
uniform float drift;
uniform float time;
uniform float grain;
uniform vec3 colors[6];

vec3 band(vec3 color, vec3 next, float t, float from, float to) {
  return mix(color, next, clamp((t - from) / (to - from), 0.0, 1.0));
}

vec3 ramp(float t) {
  vec3 color = colors[0];
  color = band(color, colors[1], t, 0.0, 0.22);
  color = band(color, colors[2], t, 0.22, 0.45);
  color = band(color, colors[3], t, 0.45, 0.65);
  color = band(color, colors[4], t, 0.65, 0.78);
  return band(color, colors[5], t, 0.78, 1.0);
}

vec3 soft(float t) {
  return (ramp(t - 0.024) + ramp(t) * 2.0 + ramp(t + 0.024)) * 0.25;
}

float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

void main() {
  vec2 p = vec2(uv.x, uv.y / aspect) - vec2(light.x, light.y / aspect);
  float c = cos(tilt);
  float s = sin(tilt);
  vec2 q = vec2(p.x * c + p.y * s, p.y * c - p.x * s) / (vec2(1.8, 0.9) * reach);
  float t = length(q);
  float angle = atan(q.y, q.x);
  t += drift * 0.05 * t * (sin(angle * 3.0 + time * 0.55) + 0.7 * sin(angle * 5.0 - time * 0.8 + t * 6.0));
  float spread = split * 0.16 * smoothstep(0.05, 0.6, t);
  vec3 color = vec3(soft(t - spread).r, soft(t).g, soft(t + spread).b);
  float noise = hash(gl_FragCoord.xy) + hash(gl_FragCoord.xy + 71.7) - 1.0;
  color += noise * (grain * 0.16 + 0.004);
  gl_FragColor = vec4(color, 1.0);
}`;

const compile = (gl: WebGLRenderingContext, type: number, source: string) => {
  const shader = gl.createShader(type);

  if (shader) {
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
  }

  return shader;
};

const createPainter = (canvas: HTMLCanvasElement) => {
  const gl = canvas.getContext("webgl", { antialias: false, depth: false });

  if (!gl) {
    return null;
  }

  const program = gl.createProgram();

  const vertex = compile(gl, gl.VERTEX_SHADER, VERTEX);
  const fragment = compile(gl, gl.FRAGMENT_SHADER, FRAGMENT);

  if (!vertex || !fragment) {
    return null;
  }

  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);

  if (gl.getProgramParameter(program, gl.LINK_STATUS) !== true) {
    return null;
  }

  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, "position");
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

  const names = ["aspect", "colors", "drift", "grain", "light", "reach", "split", "tilt", "time"];
  const locations = new Map(names.map((name) => [name, gl.getUniformLocation(program, name)]));
  const locate = (name: string) => locations.get(name) ?? null;

  return (frame: {
    colors: number[];
    drift: number;
    grain: number;
    light: ReturnType<typeof lightAt>;
    reach: number;
    split: number;
    time: number;
  }) => {
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform1f(locate("aspect"), canvas.width / Math.max(canvas.height, 1));
    gl.uniform1f(locate("drift"), frame.drift);
    gl.uniform1f(locate("grain"), frame.grain);
    gl.uniform1f(locate("reach"), frame.reach);
    gl.uniform1f(locate("split"), frame.split);
    gl.uniform1f(locate("tilt"), frame.light.tilt);
    gl.uniform1f(locate("time"), frame.time);
    gl.uniform2f(locate("light"), frame.light.x, frame.light.y);
    gl.uniform3fv(locate("colors"), frame.colors);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
};

interface LightCanvasProps {
  /** Unwrapped hours, so the light keeps turning past midnight. */
  turn: MotionValue<number>;
  sky: Sky;
  grain: number;
  drift: number;
  dispersion: number;
}

export const LightCanvas = ({ turn, sky, grain, drift, dispersion }: LightCanvasProps) => {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const painterRef = useRef<ReturnType<typeof createPainter>>(null);
  const splitRef = useRef(0);
  const visible = useInView(wrapperRef);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    const canvas = canvasRef.current;

    if (!canvas) {
      return noop;
    }

    const start = () => {
      painterRef.current = createPainter(canvas);
      canvas.hidden = painterRef.current === null;
    };

    const lose = (event: Event) => {
      event.preventDefault();
      painterRef.current = null;
      canvas.hidden = true;
    };

    const observer = new ResizeObserver(() => {
      const ratio = Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO);
      canvas.width = Math.max(1, Math.round(canvas.offsetWidth * ratio));
      canvas.height = Math.max(1, Math.round(canvas.offsetHeight * ratio));
    });

    start();
    observer.observe(canvas);
    canvas.addEventListener("webglcontextlost", lose);
    canvas.addEventListener("webglcontextrestored", start);

    return () => {
      observer.disconnect();
      canvas.removeEventListener("webglcontextlost", lose);
      canvas.removeEventListener("webglcontextrestored", start);
      setTimeout(() => {
        if (!canvas.isConnected) {
          canvas.getContext("webgl")?.getExtension("WEBGL_lose_context")?.loseContext();
        }
      }, 0);
    };
  }, []);

  useAnimationFrame((time) => {
    const wrapper = wrapperRef.current;

    if (!visible || !wrapper) {
      return;
    }

    const hour = turn.get();
    const paint = painterRef.current;

    if (!paint) {
      wrapper.style.background = sky.toCss(hour);

      return;
    }

    const velocity = Math.max(-1, Math.min(1, turn.getVelocity() / FULL_SPLIT_VELOCITY));
    splitRef.current += (velocity - splitRef.current) * 0.18;
    paint({
      colors: sky.colorsAt(hour).flat(),
      drift: reducedMotion === true ? 0 : drift,
      grain,
      light: lightAt(hour),
      reach: sky.reach,
      split: reducedMotion === true ? 0 : splitRef.current * dispersion,
      time: time / 1000,
    });
  });

  return (
    <div
      ref={wrapperRef}
      aria-hidden
      data-slot="spectrum-dial-light"
      className="pointer-events-none absolute inset-0"
    >
      <canvas ref={canvasRef} className="size-full" />
    </div>
  );
};
