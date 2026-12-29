"use client";

import { useEffect, useMemo, useRef } from "react";
import type { ComponentProps } from "react";
import { cn } from "cn";
import { useAnimationFrame, useReducedMotion } from "motion/react";

import { FRAGMENT_SOURCE, VERTEX_SOURCE } from "./halftone-shader";
import { createRippleGrid } from "./ripple-grid";
import type { RippleGrid } from "./ripple-grid";

const noop = () => null;

const FLOW_RATE = 0.15;
const STIR_FORCE = 0.02;
const CLEAR_WIDTH = 240;
const CLEAR_HEIGHT = 104;

const UNIFORMS = [
  "u_resolution",
  "u_grid",
  "u_clear",
  "u_ink",
  "u_phase",
  "u_grain",
  "u_density",
  "u_dot",
  "u_clearing",
] as const;

type UniformName = (typeof UNIFORMS)[number];

const compile = (gl: WebGLRenderingContext, type: number, source: string) => {
  const shader = gl.createShader(type);

  if (shader) {
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
  }

  return shader;
};

const createPainter = (canvas: HTMLCanvasElement) => {
  const gl = canvas.getContext("webgl", { antialias: false });

  if (!gl) {
    return null;
  }

  const vertex = compile(gl, gl.VERTEX_SHADER, VERTEX_SOURCE);
  const fragment = compile(gl, gl.FRAGMENT_SHADER, FRAGMENT_SOURCE);
  const program = gl.createProgram();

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
  const corners = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, corners);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, 1, 1, 1, -1, -1, 1, -1]), gl.STATIC_DRAW);
  const slot = gl.getAttribLocation(program, "a_corner");
  gl.enableVertexAttribArray(slot);
  gl.vertexAttribPointer(slot, 2, gl.FLOAT, false, 0, 0);

  const ripples = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, ripples);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

  const places = new Map(UNIFORMS.map((name) => [name, gl.getUniformLocation(program, name)]));

  return {
    dispose: () => {
      gl.deleteTexture(ripples);
      gl.deleteBuffer(corners);
      gl.deleteProgram(program);
      gl.deleteShader(vertex);
      gl.deleteShader(fragment);
    },
    paint: (
      uniforms: Record<UniformName, readonly number[]>,
      texels: Uint8Array<ArrayBuffer>,
      [columns, rows]: readonly [number, number],
    ) => {
      gl.viewport(0, 0, canvas.width, canvas.height);

      for (const name of UNIFORMS) {
        const place = places.get(name) ?? null;
        const [x = 0, y = 0, z = 0] = uniforms[name];

        if (uniforms[name].length === 3) {
          gl.uniform3f(place, x, y, z);
        } else if (uniforms[name].length === 2) {
          gl.uniform2f(place, x, y);
        } else {
          gl.uniform1f(place, x);
        }
      }

      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.LUMINANCE,
        columns,
        rows,
        0,
        gl.LUMINANCE,
        gl.UNSIGNED_BYTE,
        texels,
      );
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
  };
};

const readColor = (color: string) => {
  const swatch = document.createElement("canvas");
  swatch.width = 1;
  swatch.height = 1;
  const pen = swatch.getContext("2d");

  if (!pen) {
    return [1, 1, 1];
  }

  pen.fillStyle = color;
  pen.fillRect(0, 0, 1, 1);
  const [red = 255, green = 255, blue = 255] = pen.getImageData(0, 0, 1, 1).data;

  return [red / 255, green / 255, blue / 255];
};

export interface HalftoneFieldProps {
  /** Dot color, any CSS color. */
  ink?: string;
  /** Rows of dots from top to bottom. */
  rows?: number;
  /** Radius of the largest dot, as a share of its cell. */
  dotSize?: number;
  /** Pattern frequency: higher breaks the field into smaller islands. */
  grain?: number;
  /** Shifts the balance between dots and paper, -0.3 to 0.3. */
  density?: number;
  /** Drift speed; 0 holds the pattern still. */
  flow?: number;
  /** How hard the pointer stirs the dots. */
  stir?: number;
  /** Thins the dots behind a label in the top left corner, 0 to 1. */
  clearing?: number;
  /** Share a grid to send ripples in from outside. */
  grid?: RippleGrid;
}

export const HalftoneField = ({
  ink = "#e8e4dc",
  rows = 60,
  dotSize = 0.42,
  grain = 0.08,
  density = 0,
  flow = 1,
  stir = 1,
  clearing = 0,
  grid: gridProp,
  className,
  onPointerMove,
  ...props
}: HalftoneFieldProps & Omit<ComponentProps<"canvas">, keyof HalftoneFieldProps>) => {
  const reduceMotion = useReducedMotion() ?? false;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const painterRef = useRef<ReturnType<typeof createPainter>>(null);
  const inkRef = useRef<readonly number[]>([1, 1, 1]);
  const phaseRef = useRef(0);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);
  const ownGrid = useMemo(() => createRippleGrid(), []);
  const grid = gridProp ?? ownGrid;

  useEffect(() => {
    const canvas = canvasRef.current;

    if (!canvas) {
      return noop;
    }

    const painter = createPainter(canvas);
    painterRef.current = painter;

    return () => {
      painterRef.current = null;
      painter?.dispose();
    };
  }, []);

  useEffect(() => {
    inkRef.current = readColor(ink);
  }, [ink]);

  useAnimationFrame((_, elapsed) => {
    const canvas = canvasRef.current;
    const painter = painterRef.current;

    if (!canvas || !painter || canvas.clientHeight === 0) {
      return;
    }

    const delta = elapsed / 1000;
    const pixelRatio = Math.min(2, window.devicePixelRatio || 1);
    const width = Math.round(canvas.clientWidth * pixelRatio);
    const height = Math.round(canvas.clientHeight * pixelRatio);

    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }

    const columns = Math.ceil((width / height) * rows);
    const cell = canvas.clientHeight / rows;
    grid.resize(columns, rows);
    phaseRef.current += reduceMotion ? 0 : delta * flow * FLOW_RATE;

    painter.paint(
      {
        u_clear: [CLEAR_WIDTH / cell, CLEAR_HEIGHT / cell],
        u_clearing: [clearing],
        u_density: [density],
        u_dot: [dotSize],
        u_grain: [grain],
        u_grid: [columns, rows],
        u_ink: inkRef.current,
        u_phase: [phaseRef.current],
        u_resolution: [width, height],
      },
      grid.step(delta),
      [columns, rows],
    );
  });

  return (
    <canvas
      {...props}
      ref={canvasRef}
      aria-hidden
      data-slot="halftone-field"
      className={cn("block size-full", className)}
      onPointerMove={(event) => {
        onPointerMove?.(event);

        const box = event.currentTarget.getBoundingClientRect();
        const last = lastPointRef.current;
        const x = event.clientX - box.left;
        const y = event.clientY - box.top;
        lastPointRef.current = { x, y };

        if (!last || reduceMotion) {
          return;
        }

        const travel = Math.min(60, Math.hypot(x - last.x, y - last.y));
        const hops = Math.max(1, Math.ceil(travel / 12));

        for (let hop = 1; hop <= hops; hop += 1) {
          const share = hop / hops;

          grid.poke(
            (last.x + (x - last.x) * share) / box.width,
            (last.y + (y - last.y) * share) / box.height,
            (-STIR_FORCE * stir * travel) / hops,
          );
        }
      }}
      onPointerLeave={() => {
        lastPointRef.current = null;
      }}
    />
  );
};
