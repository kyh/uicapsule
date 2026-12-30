import { MAX_BLOBS, MAX_STRANDS } from "./goo-simulation";
import type { GooReading } from "./goo-simulation";

const vertexSource = `#version 300 es
void main() {
  vec2 corner = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(corner * 2.0 - 1.0, 0.0, 1.0);
}
`;

const fragmentSource = `#version 300 es
precision highp float;

uniform vec2 uSize;
uniform int uBlobCount;
uniform int uStrandCount;
uniform vec3 uBlobs[${MAX_BLOBS}];
uniform vec2 uSmears[${MAX_BLOBS}];
uniform vec3 uColors[${MAX_BLOBS}];
uniform vec4 uStrands[${MAX_STRANDS}];
uniform vec4 uCords[${MAX_STRANDS}];
uniform float uViscosity;
uniform float uGloss;
uniform float uGlow;

out vec4 outColor;

void blend(inout vec3 field, vec3 next) {
  float h = clamp(0.5 + 0.5 * (next.z - field.z) / uViscosity, 0.0, 1.0);
  field = vec3(mix(next.xy, field.xy, h), mix(next.z, field.z, h) - uViscosity * h * (1.0 - h));
}

void main() {
  vec2 p = (gl_FragCoord.xy * 2.0 - uSize) / uSize.y;
  vec3 field = vec3(0.0, 1.0, 1000.0);
  vec4 tint = vec4(0.0);
  float core = 0.0;
  float girth = 0.0;

  for (int i = 0; i < uBlobCount; i++) {
    vec3 blob = uBlobs[i];
    vec2 offset = p - blob.xy;
    vec2 axis = uSmears[i];
    float amount = length(axis);
    axis = amount > 0.0001 ? axis / amount : vec2(1.0, 0.0);
    float along = dot(offset, axis) / (1.0 + amount);
    vec2 across = (offset - dot(offset, axis) * axis) * (1.0 + amount);
    vec2 local = along * axis + across;
    float reach = length(local);
    float d = reach - blob.z;
    vec2 slope = reach > 0.0001 ? local / reach : vec2(0.0, 1.0);
    blend(field, vec3(slope, d));
    float weight = exp(-d * 15.0);
    tint += vec4(uColors[i] * weight, weight);
    core += weight * smoothstep(0.0, 0.42, reach / max(blob.z, 0.001));
    girth += weight * blob.z;
  }

  for (int i = 0; i < uStrandCount; i++) {
    vec2 start = uStrands[i].xy;
    vec2 span = uStrands[i].zw - start;
    vec4 cord = uCords[i];
    float run = max(length(span), 0.01);
    float t = clamp(dot(p - start, span) / (run * run), 0.0, 1.0);
    float u = abs(t * 2.0 - 1.0);
    float width = cord.x * (cord.y + (1.0 - cord.y) * u * u);
    vec2 offset = p - start - span * t;
    float reach = length(offset);
    float taper = cord.x * (1.0 - cord.y) * 4.0 * u / run;
    float d = (reach - width) / sqrt(1.0 + taper * taper);
    vec2 slope = reach > 0.0001 ? offset / reach : vec2(0.0, 1.0);
    blend(field, vec3(slope, d));
    float weight = exp(-d * 15.0);
    vec3 color = mix(uColors[int(cord.z)], uColors[int(cord.w)], smoothstep(0.15, 0.85, t));
    tint += vec4(color * weight, weight);
    core += weight * smoothstep(0.0, 0.42, reach / max(width, 0.001));
    girth += weight * 0.3;
  }

  vec3 base = tint.rgb / max(tint.a, 0.000001);
  float d = field.z;
  float pixel = 2.0 / uSize.y;
  float cover = clamp(0.5 - d / (pixel * 1.6), 0.0, 1.0);
  float halo = (exp(-max(d, 0.0) * 9.0) * 0.17 + exp(-max(d, 0.0) * 34.0) * 0.2) * uGlow;
  vec3 color = base * halo;

  if (cover > 0.0) {
    float inside = max(-d, 0.0);
    float tilt = core / tint.a;
    float body = max(girth / tint.a, 0.02);
    float slant = dot(field.xy * tilt, vec2(0.53, 0.848));
    float edge = 1.0 - smoothstep(0.02, 0.12 + 0.42 * body, inside);
    vec3 lit = base * (0.5 + 0.12 * slant + 0.52 * edge);

    vec2 dome = field.xy * tilt * clamp(1.0 - inside / body, 0.0, 1.0);
    vec2 side = dome - vec2(0.53, 0.848) * 0.74;
    float across = dot(side, vec2(0.848, -0.53));
    float along = dot(side, vec2(0.53, 0.848));
    float glint = exp(-across * across * 9.0 - along * along * 34.0);
    float spark = exp(-across * across * 60.0 - along * along * 160.0);
    lit += (glint * 0.2 + spark * 0.26) * uGloss;
    lit = smoothstep(0.0, 1.0, lit);
    color = mix(color, lit, cover);
  }

  float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5;
  outColor = vec4(color + grain / 255.0, 1.0);
}
`;

export interface GooLook {
  viscosity: number;
  gloss: number;
  glow: number;
}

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

  console.error("gooey-chart shader failed:", gl.getShaderInfoLog(shader));
  gl.deleteShader(shader);

  return null;
};

const link = (gl: WebGL2RenderingContext) => {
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

const createLiquid = (gl: WebGL2RenderingContext) => {
  const program = link(gl);

  if (program === null) {
    return null;
  }

  const activate = gl.useProgram.bind(gl);
  activate(program);
  const at = (name: string) => gl.getUniformLocation(program, name);

  const uniforms = {
    blobCount: at("uBlobCount"),
    blobs: at("uBlobs"),
    colors: at("uColors"),
    cords: at("uCords"),
    gloss: at("uGloss"),
    glow: at("uGlow"),
    size: at("uSize"),
    smears: at("uSmears"),
    strandCount: at("uStrandCount"),
    strands: at("uStrands"),
    viscosity: at("uViscosity"),
  };

  const blobData = new Float32Array(MAX_BLOBS * 3);
  const smearData = new Float32Array(MAX_BLOBS * 2);
  const colorData = new Float32Array(MAX_BLOBS * 3);
  const strandData = new Float32Array(MAX_STRANDS * 4);
  const cordData = new Float32Array(MAX_STRANDS * 4);

  const load = ({ blobs, strands }: GooReading) => {
    for (const [index, blob] of blobs.entries()) {
      blobData.set([blob.x, blob.y, blob.radius], index * 3);
      smearData.set([blob.smearX, blob.smearY], index * 2);
      colorData.set(blob.rgb, index * 3);
    }

    for (const [index, { end, from, start, to, waist, width }] of strands.entries()) {
      strandData.set([start.x, start.y, end.x, end.y], index * 4);
      cordData.set([width, waist, from, to], index * 4);
    }
  };

  return {
    draw(reading: GooReading, look: GooLook) {
      const { width, height } = gl.canvas;
      load(reading);
      gl.viewport(0, 0, width, height);
      gl.uniform2f(uniforms.size, width, height);
      gl.uniform1i(uniforms.blobCount, reading.blobs.length);
      gl.uniform1i(uniforms.strandCount, reading.strands.length);
      gl.uniform3fv(uniforms.blobs, blobData);
      gl.uniform2fv(uniforms.smears, smearData);
      gl.uniform3fv(uniforms.colors, colorData);
      gl.uniform4fv(uniforms.strands, strandData);
      gl.uniform4fv(uniforms.cords, cordData);
      gl.uniform1f(uniforms.viscosity, look.viscosity);
      gl.uniform1f(uniforms.gloss, look.gloss);
      gl.uniform1f(uniforms.glow, look.glow);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },

    dispose() {
      gl.deleteProgram(program);
    },
  };
};

const createFlat = (context: CanvasRenderingContext2D) => ({
  draw({ blobs }: GooReading) {
    const { width, height } = context.canvas;
    const unit = height / 2;
    context.clearRect(0, 0, width, height);

    for (const blob of blobs) {
      const x = width / 2 + blob.x * unit;
      const y = height / 2 - blob.y * unit;
      const radius = Math.max(blob.radius * unit, 0.01);
      const shade = context.createRadialGradient(x, y, 0, x, y, radius);
      shade.addColorStop(0, `color-mix(in srgb, ${blob.color} 55%, black)`);
      shade.addColorStop(0.75, blob.color);
      context.fillStyle = shade;
      context.beginPath();
      context.arc(x, y, radius, 0, Math.PI * 2);
      context.fill();
    }
  },

  dispose: () => null,
});

export const createGooRenderer = (canvas: HTMLCanvasElement) => {
  const gl = canvas.getContext("webgl2", {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
  });

  if (gl) {
    return createLiquid(gl);
  }

  const context = canvas.getContext("2d");

  return context ? createFlat(context) : null;
};
