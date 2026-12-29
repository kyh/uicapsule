import { GRID, MAP_EXTENT, ORB_RADIUS } from "./orb-simulation";
import type { OrbReading } from "./orb-simulation";

const vertexSource = `#version 300 es
void main() {
  vec2 corner = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(corner * 2.0 - 1.0, 0.0, 1.0);
}
`;

const fragmentSource = `#version 300 es
precision highp float;

uniform sampler2D uSurface;
uniform vec2 uSize;
uniform float uUnit;
uniform vec2 uOffset;
uniform vec3 uBody;
uniform vec4 uSpin;
uniform float uTime;
uniform float uRipple;
uniform float uBend;
uniform float uDispersion;
uniform float uHue;
uniform float uIridescence;
uniform float uShadow;

out vec4 outColor;

const float RADIUS = ${ORB_RADIUS.toFixed(3)};
const float EXTENT = ${MAP_EXTENT.toFixed(3)};
const float GRID = ${GRID.toFixed(1)};

vec4 permute(vec4 x) { return mod((x * 34.0 + 1.0) * x, 289.0); }

float simplex(vec3 v) {
  vec3 i = floor(v + dot(v, vec3(1.0 / 3.0)));
  vec3 x0 = v - i + dot(i, vec3(1.0 / 6.0));
  vec3 g = step(x0.yzx, x0.xyz);
  vec3 l = 1.0 - g;
  vec3 i1 = min(g.xyz, l.zxy);
  vec3 i2 = max(g.xyz, l.zxy);
  vec3 x1 = x0 - i1 + 1.0 / 6.0;
  vec3 x2 = x0 - i2 + 1.0 / 3.0;
  vec3 x3 = x0 - 0.5;
  i = mod(i, 289.0);
  vec4 p = permute(permute(permute(i.z + vec4(0.0, i1.z, i2.z, 1.0))
    + i.y + vec4(0.0, i1.y, i2.y, 1.0))
    + i.x + vec4(0.0, i1.x, i2.x, 1.0));
  vec4 j = mod(p, 49.0);
  vec4 gx = floor(j / 7.0) * (2.0 / 7.0) - 13.0 / 14.0;
  vec4 gy = mod(j, 7.0) * (2.0 / 7.0) - 13.0 / 14.0;
  vec4 gz = 1.0 - abs(gx) - abs(gy);
  vec4 b0 = vec4(gx.xy, gy.xy);
  vec4 b1 = vec4(gx.zw, gy.zw);
  vec4 s0 = floor(b0) * 2.0 + 1.0;
  vec4 s1 = floor(b1) * 2.0 + 1.0;
  vec4 sh = -step(gz, vec4(0.0));
  vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
  vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
  vec3 p0 = normalize(vec3(a0.xy, gz.x));
  vec3 p1 = normalize(vec3(a0.zw, gz.y));
  vec3 p2 = normalize(vec3(a1.xy, gz.z));
  vec3 p3 = normalize(vec3(a1.zw, gz.w));
  vec4 m = max(0.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
  m *= m;
  return 42.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
}

vec3 unspin(vec3 v) {
  return v + 2.0 * cross(-uSpin.xyz, cross(-uSpin.xyz, v) + uSpin.w * v);
}

float surface(vec2 at) {
  vec2 uv = (at + EXTENT) / (2.0 * EXTENT);
  return texture(uSurface, uv * (GRID - 1.0) / GRID + 0.5 / GRID).r;
}

vec2 mapOf(vec3 dir) {
  float across = length(dir.xy);
  return across < 0.0001 ? vec2(0.0) : dir.xy / across * acos(clamp(dir.z, -1.0, 1.0));
}

vec3 facing(vec2 p, float radius) {
  vec2 q = p / radius;
  float d2 = dot(q, q);
  return d2 < 1.0 ? vec3(q, sqrt(1.0 - d2)) : vec3(q / sqrt(d2), 0.0);
}

vec3 spectrum(float t) {
  vec3 wave = cos(6.28318 * (t + uHue + vec3(0.0, 0.33, 0.67)));
  return vec3(0.8, 0.8, 0.9) + 0.4 * uIridescence * wave;
}

float grainAt(vec3 dir) {
  return simplex(unspin(dir) * RADIUS * 2.0 + uTime * 0.2);
}

float bodyAt(vec3 dir) {
  float body = uBody.x * (dir.x * dir.x - dir.y * dir.y)
    + uBody.y * 2.0 * dir.x * dir.y
    + uBody.z * (1.0 - 2.0 * dir.z * dir.z);
  return RADIUS * (1.0 + body) + surface(mapOf(dir));
}

void main() {
  vec2 world = (gl_FragCoord.xy - 0.5 * uSize) / uUnit;
  vec2 p = world - uOffset;
  float reach = length(p);
  float pixel = 1.0 / uUnit;

  if (reach > RADIUS * 1.5) {
    vec2 fall = (world - vec2(uOffset.x * 0.8, -1.56)) / vec2(0.95, 0.1);
    float pool = exp(-dot(fall, fall) * 1.6) * uShadow;
    vec3 fringe = mix(vec3(0.32, 0.34, 0.5), spectrum(length(fall) * 0.6 - uTime * 0.1) * 0.8, 0.55);
    outColor = vec4(fringe * pool * 0.3, pool * 0.3);
    return;
  }

  vec3 limb = vec3(p / max(reach, 0.0001), 0.0);
  float limbBody = bodyAt(limb);
  float limbGrain = grainAt(limb) * 0.08 * uRipple;
  float cover = clamp((limbBody + limbGrain - reach) / (pixel * 1.5) + 0.5, 0.0, 1.0);

  vec2 fall = (world - vec2(uOffset.x * 0.8, -1.56)) / vec2(0.95, 0.1);
  float pool = exp(-dot(fall, fall) * 1.6) * uShadow * 0.3;
  vec3 poolColor = mix(vec3(0.32, 0.34, 0.5), spectrum(length(fall) * 0.6 - uTime * 0.1) * 0.8, 0.55);

  if (cover <= 0.0) {
    outColor = vec4(poolColor * pool, pool);
    return;
  }

  float shell = limbBody + limbGrain * 0.1 - 0.01;
  vec3 dir = facing(p, shell);
  float inner = smoothstep(0.95, 0.5, reach / shell);
  dir = facing(p, mix(shell, bodyAt(dir), inner));
  float grain = grainAt(dir);
  vec2 at = mapOf(dir);
  vec2 e = vec2(EXTENT * 2.0 / GRID, 0.0);
  vec2 slope = vec2(surface(at + e) - surface(at - e), surface(at + e.yx) - surface(at - e.yx))
    / (2.0 * e.x);
  vec3 normal = normalize(vec3(dir.xy - slope * (0.2 + 0.3 * dir.z), dir.z + 0.02));

  vec3 view = normalize(vec3(-p, 5.0 - dir.z * RADIUS));
  float fresnel = pow(1.0 - max(dot(normal, view), 0.0), 2.5);
  float lens = fresnel * 1.5 * uBend + grain * 0.3 + (p.y + uOffset.y) * 0.2
    + surface(at) * 2.4;
  vec3 bent = vec3(
    spectrum(lens + uDispersion).r,
    spectrum(lens).g,
    spectrum(lens - uDispersion).b
  );
  vec3 color = mix(bent, vec3(0.96, 0.96, 0.98), (1.0 - fresnel) * 0.5);

  if (fresnel > 0.12) {
    float strand = smoothstep(0.7, 1.0, simplex(vec3(p, dir.z * RADIUS) * 10.0 + uTime * 0.1));
    color += strand * spectrum(grain + uTime) * 0.5 * fresnel;
  }

  vec3 key = normalize(vec3(1.0, 2.0, 1.0) + vec3(0.0, 0.0, 2.45));
  float gloss = max(dot(normalize(normal - vec3(slope * 0.4, 0.0)), key), 0.0);
  color += 0.4 * pow(gloss, 30.0) + 0.25 * pow(gloss, 220.0);

  float rim = smoothstep(0.32, 0.0, dir.z);
  float lit = 0.5 + 0.5 * dot(normalize(dir.xy + 0.0001), normalize(vec2(0.5, 0.85)));
  color += rim * lit * lit * 0.22;
  color -= rim * (1.0 - lit) * (1.0 - lit) * vec3(0.16, 0.14, 0.04);

  float alpha = (0.9 + fresnel * 0.1) * cover;
  color = clamp(color, 0.0, 1.0);
  outColor = vec4(color * alpha + poolColor * pool * (1.0 - alpha), alpha + pool * (1.0 - alpha));
}
`;

export interface OrbLook {
  ripple: number;
  refraction: number;
  dispersion: number;
  hue: number;
  iridescence: number;
  shadow: number;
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

  console.error("liquid-glass-orb shader failed:", gl.getShaderInfoLog(shader));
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

export const createOrbRenderer = (canvas: HTMLCanvasElement, surface: Float32Array) => {
  const gl = canvas.getContext("webgl2", {
    alpha: true,
    antialias: false,
    depth: false,
    premultipliedAlpha: true,
    stencil: false,
  });

  const program = gl ? link(gl) : null;

  if (!gl || !program) {
    return null;
  }

  const activate = gl.useProgram.bind(gl);
  activate(program);
  const at = (name: string) => gl.getUniformLocation(program, name);

  const uniforms = {
    bend: at("uBend"),
    dispersion: at("uDispersion"),
    hue: at("uHue"),
    iridescence: at("uIridescence"),
    offset: at("uOffset"),
    ripple: at("uRipple"),
    shadow: at("uShadow"),
    body: at("uBody"),
    size: at("uSize"),
    spin: at("uSpin"),
    time: at("uTime"),
    unit: at("uUnit"),
  };

  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, GRID, GRID, 0, gl.RED, gl.FLOAT, surface);

  return {
    resize(width: number, height: number) {
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
        gl.viewport(0, 0, width, height);
      }
    },

    draw(reading: OrbReading, look: OrbLook, time: number, unit: number) {
      const { orientation } = reading;
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, GRID, GRID, gl.RED, gl.FLOAT, surface);
      gl.uniform2f(uniforms.size, canvas.width, canvas.height);
      gl.uniform1f(uniforms.unit, unit);
      gl.uniform2f(uniforms.offset, reading.offsetX, reading.offsetY);
      gl.uniform3f(uniforms.body, reading.stretchA, reading.stretchB, reading.flatten);
      gl.uniform4f(uniforms.spin, orientation.x, orientation.y, orientation.z, orientation.w);
      gl.uniform1f(uniforms.time, time);
      gl.uniform1f(uniforms.ripple, look.ripple);
      gl.uniform1f(uniforms.bend, (look.refraction - 1) / 0.52);
      gl.uniform1f(uniforms.dispersion, look.dispersion * 0.12);
      gl.uniform1f(uniforms.hue, look.hue / 360);
      gl.uniform1f(uniforms.iridescence, look.iridescence);
      gl.uniform1f(uniforms.shadow, look.shadow);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },

    dispose() {
      gl.deleteTexture(texture);
      gl.deleteProgram(program);
    },
  };
};
