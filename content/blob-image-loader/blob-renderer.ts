import { MAX_ORBS, MAX_SPARKS } from "./blob-motion";
import type { BlobPose } from "./blob-motion";

const veilVertex = `#version 300 es
void main() {
  vec2 corner = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(corner * 2.0 - 1.0, 0.0, 1.0);
}
`;

const veilFragment = `#version 300 es
precision highp float;

uniform vec2 uSize;
uniform float uDensity;
uniform int uCount;
uniform vec4 uOrbs[${MAX_ORBS}];
uniform float uHole;
uniform float uRim;
uniform float uRipple;
uniform float uTime;
uniform float uViscosity;
uniform float uGloss;
uniform float uGrid;
uniform vec3 uColor;
uniform vec3 uBackdrop;

out vec4 outColor;

vec3 toned(float tone) {
  return tone > 0.0 ? mix(uColor, vec3(1.0), tone * 0.3) : uColor * (1.0 + tone * 0.18);
}

void blend(inout vec3 field, vec3 next) {
  float h = clamp(0.5 + 0.5 * (next.z - field.z) / uViscosity, 0.0, 1.0);
  field = vec3(mix(next.xy, field.xy, h), mix(next.z, field.z, h) - uViscosity * h * (1.0 - h));
}

float gridAt(vec2 pixel) {
  vec2 cell = abs(fract(pixel / 40.0 + 0.5) - 0.5) * 40.0;
  float line = 1.0 - smoothstep(0.35, 0.85, min(cell.x, cell.y));
  vec2 off = pixel * uDensity / uSize - 0.5;
  return line * (1.0 - smoothstep(0.28, 0.7, length(off)));
}

void main() {
  vec2 p = (gl_FragCoord.xy * 2.0 - uSize) / uSize.x;
  vec3 field = vec3(0.0, 1.0, 1000.0);
  vec4 tint = vec4(0.0);
  float girth = 0.0;

  for (int i = 0; i < uCount; i++) {
    vec4 orb = uOrbs[i];
    vec2 offset = p - orb.xy;
    float reach = max(length(offset), 0.0001);
    float d = reach - orb.z;
    blend(field, vec3(offset / reach, d));
    float weight = exp(-d * 17.0);
    tint += vec4(toned(orb.w) * weight, weight);
    girth += weight * orb.z;
  }

  float far = max(length(p), 0.0001);
  float hollow = 1.0;

  if (uHole > -0.5) {
    float angle = atan(p.y, p.x);
    float wave = sin(angle * 3.0 + uTime * 2.1) * 0.5
      + sin(angle * 5.0 - uTime * 3.0 + 1.3) * 0.32
      + sin(angle * 9.0 + uTime * 2.4 + 4.0) * 0.18;
    float swell = wave * uRipple;
    hollow = far - uHole - swell * 1.25;
    float d = far - max(uHole + uRim, 0.0) - swell;
    blend(field, vec3(p / far, d));
    float weight = exp(-d * 17.0);
    tint += vec4(uColor * weight, weight);
    girth += weight * uRim;
  }

  vec3 base = tint.rgb / max(tint.a, 1e-12);
  float body = max(girth / max(tint.a, 1e-12), 0.02);
  float pixel = 2.0 / uSize.x;
  float d = field.z;
  float cover = clamp(0.5 - d / (pixel * 1.6), 0.0, 1.0);

  vec2 screen = vec2(gl_FragCoord.x, uSize.y - gl_FragCoord.y) / uDensity;
  vec3 color = uBackdrop + uColor * gridAt(screen) * 0.075 * uGrid;
  color += uColor * (exp(-max(d, 0.0) * 13.0) * 0.16 + exp(-max(d, 0.0) * 60.0) * 0.12);

  float inside = max(min(-d, hollow), 0.0);
  vec2 dome = field.xy * clamp(1.0 - inside / body, 0.0, 1.0);
  vec2 side = dome - vec2(-0.42, 0.62);
  float glint = exp(-dot(side, side) * 7.0);
  float spark = exp(-dot(side, side) * 60.0);
  vec3 lit = base * (1.0 + 0.1 * dot(dome, vec2(-0.5, 0.86)));
  lit = mix(lit, vec3(1.0, 0.86, 0.94), (glint * 0.16 + spark * 0.34) * uGloss);
  color = mix(color, lit, cover);

  float shown = clamp(0.5 - hollow / (pixel * 1.6), 0.0, 1.0);
  float glaze = exp(min(hollow, 0.0) * 22.0) * 0.6;
  vec4 lens = vec4(uColor * glaze, glaze);
  outColor = mix(vec4(color, 1.0), lens, shown);
}
`;

const sparkVertex = `#version 300 es
layout(location = 0) in vec4 aSpark;
uniform vec2 uSize;
uniform float uDensity;
out float vLight;

void main() {
  gl_Position = vec4(aSpark.x, aSpark.y * uSize.x / uSize.y, 0.0, 1.0);
  gl_PointSize = aSpark.z * 26.0 * uDensity;
  vLight = aSpark.w;
}
`;

const sparkFragment = `#version 300 es
precision highp float;
in float vLight;
uniform vec3 uColor;
out vec4 outColor;

void main() {
  float reach = length(gl_PointCoord - 0.5) * 26.0;
  float dot = 1.0 - smoothstep(1.0, 2.0, reach);
  float halo = exp(-reach * 0.42) * 0.5 * (1.0 - smoothstep(9.0, 13.0, reach));
  outColor = vec4((vec3(1.0) * dot + mix(vec3(1.0), uColor, 0.35) * halo) * vLight, dot * vLight);
}
`;

export interface BlobLook {
  color: string;
  backdrop: string;
  viscosity: number;
  gloss: number;
  grid: boolean;
}

const channel = (hex: string, index: number) => {
  const digits = hex.replace("#", "");
  const size = digits.length < 6 ? 1 : 2;
  const part = digits.slice(index * size, (index + 1) * size);

  return (Number.parseInt(size === 1 ? part + part : part, 16) || 0) / 255;
};

const compile = (gl: WebGL2RenderingContext, type: GLenum, source: string) => {
  const shader = gl.createShader(type);

  if (shader === null) {
    return null;
  }

  gl.shaderSource(shader, source);
  gl.compileShader(shader);

  if (gl.getShaderParameter(shader, gl.COMPILE_STATUS) === true) {
    return shader;
  }

  console.error("blob-image-loader shader failed:", gl.getShaderInfoLog(shader));
  gl.deleteShader(shader);

  return null;
};

const link = (gl: WebGL2RenderingContext, vertexSource: string, fragmentSource: string) => {
  const vertex = compile(gl, gl.VERTEX_SHADER, vertexSource);
  const fragment = compile(gl, gl.FRAGMENT_SHADER, fragmentSource);

  if (vertex === null || fragment === null) {
    return null;
  }

  const program = gl.createProgram();
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  gl.deleteShader(vertex);
  gl.deleteShader(fragment);

  return gl.getProgramParameter(program, gl.LINK_STATUS) === true ? program : null;
};

const sparkLight = (age: number, life: number) => Math.sin(Math.min(age / life, 1) * Math.PI);

const createWet = (gl: WebGL2RenderingContext) => {
  const veil = link(gl, veilVertex, veilFragment);
  const sparkle = link(gl, sparkVertex, sparkFragment);

  if (veil === null || sparkle === null) {
    return null;
  }

  const activate = gl.useProgram.bind(gl);
  const at = (name: string) => gl.getUniformLocation(veil, name);
  const near = (name: string) => gl.getUniformLocation(sparkle, name);

  const uniforms = {
    backdrop: at("uBackdrop"),
    color: at("uColor"),
    count: at("uCount"),
    density: at("uDensity"),
    gloss: at("uGloss"),
    grid: at("uGrid"),
    hole: at("uHole"),
    orbs: at("uOrbs"),
    rim: at("uRim"),
    ripple: at("uRipple"),
    size: at("uSize"),
    sparkColor: near("uColor"),
    sparkDensity: near("uDensity"),
    sparkSize: near("uSize"),
    time: at("uTime"),
    viscosity: at("uViscosity"),
  };

  const orbData = new Float32Array(MAX_ORBS * 4);
  const sparkData = new Float32Array(MAX_SPARKS * 4);
  const plain = gl.createVertexArray();
  const points = gl.createVertexArray();
  const buffer = gl.createBuffer();
  gl.bindVertexArray(points);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, sparkData.byteLength, gl.DYNAMIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);

  return {
    draw(pose: BlobPose, look: BlobLook, density: number) {
      const { width, height } = gl.canvas;
      const [red, green, blue] = [0, 1, 2].map((index) => channel(look.color, index));

      for (const [index, orb] of pose.orbs.entries()) {
        orbData.set([orb.x, orb.y, orb.radius, orb.tone], index * 4);
      }

      for (const [index, spark] of pose.sparks.entries()) {
        const hidden = pose.orbs.some(
          (orb) => Math.hypot(spark.x - orb.x, spark.y - orb.y) < orb.radius * 1.15,
        );

        const light = hidden ? 0 : sparkLight(spark.age, spark.life);
        sparkData.set([spark.x, spark.y, spark.size, light], index * 4);
      }

      gl.viewport(0, 0, width, height);
      gl.disable(gl.BLEND);
      activate(veil);
      gl.bindVertexArray(plain);
      gl.uniform2f(uniforms.size, width, height);
      gl.uniform1f(uniforms.density, density);
      gl.uniform1i(uniforms.count, pose.orbs.length);
      gl.uniform4fv(uniforms.orbs, orbData);
      gl.uniform1f(uniforms.hole, pose.hole);
      gl.uniform1f(uniforms.rim, pose.rim);
      gl.uniform1f(uniforms.ripple, pose.ripple);
      gl.uniform1f(uniforms.time, pose.time);
      gl.uniform1f(uniforms.viscosity, look.viscosity);
      gl.uniform1f(uniforms.gloss, look.gloss);
      gl.uniform1f(uniforms.grid, look.grid ? 1 : 0);
      gl.uniform3f(uniforms.color, red ?? 1, green ?? 0, blue ?? 0.5);
      gl.uniform3f(
        uniforms.backdrop,
        channel(look.backdrop, 0),
        channel(look.backdrop, 1),
        channel(look.backdrop, 2),
      );
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      if (pose.sparks.length > 0) {
        activate(sparkle);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE);
        gl.bindVertexArray(points);
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, sparkData);
        gl.uniform2f(uniforms.sparkSize, width, height);
        gl.uniform1f(uniforms.sparkDensity, density);
        gl.uniform3f(uniforms.sparkColor, red ?? 1, green ?? 0, blue ?? 0.5);
        gl.drawArrays(gl.POINTS, 0, pose.sparks.length);
      }
    },

    dispose() {
      gl.deleteBuffer(buffer);
      gl.deleteVertexArray(plain);
      gl.deleteVertexArray(points);
      gl.deleteProgram(veil);
      gl.deleteProgram(sparkle);
    },
  };
};

const createFlat = (context: CanvasRenderingContext2D) => ({
  draw({ hole, orbs, rim }: BlobPose, look: BlobLook) {
    const { width, height } = context.canvas;
    const unit = width / 2;

    const fill = (x: number, y: number, radius: number) => {
      context.beginPath();
      context.arc(unit + x * unit, height / 2 - y * unit, Math.max(radius, 0) * unit, 0, 7);
      context.fill();
    };

    context.globalCompositeOperation = "source-over";
    context.fillStyle = look.backdrop;
    context.fillRect(0, 0, width, height);
    context.fillStyle = look.color;

    for (const orb of orbs) {
      fill(orb.x, orb.y, orb.radius);
    }

    if (hole > 0) {
      fill(0, 0, hole + rim);
      context.globalCompositeOperation = "destination-out";
      fill(0, 0, hole);
    }
  },

  dispose: () => null,
});

export const createBlobRenderer = (canvas: HTMLCanvasElement) => {
  const gl = canvas.getContext("webgl2", {
    alpha: true,
    antialias: false,
    depth: false,
    premultipliedAlpha: true,
    stencil: false,
  });

  if (gl) {
    return createWet(gl);
  }

  const context = canvas.getContext("2d");

  return context ? createFlat(context) : null;
};
