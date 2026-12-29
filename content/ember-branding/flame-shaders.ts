const noise = `
vec3 mod289(vec3 x) { return x - floor(x / 289.0) * 289.0; }
vec2 mod289(vec2 x) { return x - floor(x / 289.0) * 289.0; }
vec3 permute(vec3 x) { return mod289((x * 34.0 + 1.0) * x); }

float simplex(vec2 v) {
  const vec4 C = vec4(0.211324865405187, 0.366025403784439, -0.577350269189626, 0.024390243902439);
  vec2 i = floor(v + dot(v, C.yy));
  vec2 x0 = v - i + dot(i, C.xx);
  vec2 i1 = x0.x > x0.y ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
  vec4 x12 = x0.xyxy + C.xxzz;
  x12.xy -= i1;
  i = mod289(i);
  vec3 p = permute(permute(i.y + vec3(0.0, i1.y, 1.0)) + i.x + vec3(0.0, i1.x, 1.0));
  vec3 m = max(0.5 - vec3(dot(x0, x0), dot(x12.xy, x12.xy), dot(x12.zw, x12.zw)), 0.0);
  m *= m;
  m *= m;
  vec3 x = 2.0 * fract(p * C.www) - 1.0;
  vec3 h = abs(x) - 0.5;
  vec3 a0 = x - floor(x + 0.5);
  m *= 1.79284291400159 - 0.85373472095314 * (a0 * a0 + h * h);
  vec3 g;
  g.x = a0.x * x0.x + h.x * x0.y;
  g.yz = a0.yz * x12.xz + h.yz * x12.yw;
  return 130.0 * dot(m, g);
}

const mat2 TURN = mat2(0.87758, 0.47943, -0.47943, 0.87758);

float fbm(vec2 x, int octaves) {
  float sum = 0.0;
  float gain = 0.5;
  for (int i = 0; i < octaves; i++) {
    sum += gain * simplex(x);
    x = TURN * x * 2.0 + 100.0;
    gain *= 0.5;
  }
  return sum;
}
`;

export const flameVertex = `#version 300 es
void main() {
  vec2 corner = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(corner * 2.0 - 1.0, 0.0, 1.0);
}
`;

export const flameFragment = `#version 300 es
precision highp float;

uniform vec2 uResolution;
uniform vec2 uCenter;
uniform vec2 uLean;
uniform float uZoom;
uniform float uTime;
uniform float uClimb;
uniform float uTurbulence;
uniform float uLevel;
uniform float uSmoke;
uniform float uMarkMix;
uniform float uMarkSize;
uniform float uFooting;
uniform float uFootingScale;
uniform vec3 uHalo;
uniform vec3 uCore;
uniform sampler2D uAir;
uniform sampler2D uMark;

out vec4 fragColor;
${noise}
float markDistance(vec2 at) {
  vec2 st = at / uMarkSize * vec2(0.5, -0.5) + 0.5;
  vec2 inside = clamp(st, 0.004, 0.996);
  return (texture(uMark, inside).r + length(st - inside) * 2.0) * uMarkSize;
}

void main() {
  vec2 st = gl_FragCoord.xy / uResolution;
  vec2 uv = (st - 0.5) * 2.0;
  uv.x *= uResolution.x / uResolution.y;
  uv = (uv - uCenter) * uZoom;

  vec3 air = texture(uAir, st).xyz;
  vec2 p = uv - air.xy;
  float dist = length(vec2(p.x - uLean.x, (p.y - uLean.y) * 0.6)) - air.z * 0.35 + (1.0 - uLevel) * 0.9;

  float reach = uMarkMix * step(max(abs(uv.x), abs(uv.y) * 0.8), uMarkSize * 1.35);
  float smoky = uSmoke * step(abs(uv.x), 0.9);
  vec3 dark = vec3(0.01);
  if (dist > 1.3 && reach < 0.01 && smoky < 0.01) {
    fragColor = vec4(dark, 1.0);
    return;
  }

  vec2 field = p * uTurbulence;
  vec2 q = vec2(
    fbm(field - vec2(0.0, uClimb * 0.45), 5),
    fbm(field + vec2(1.0, 1.0 - uClimb * 0.45), 5)
  );
  vec2 r = vec2(
    fbm(field + q + vec2(1.7, 9.2 - uClimb) + 0.15 * uTime, 5),
    fbm(field + q + vec2(8.3, 2.8 - uClimb) + 0.126 * uTime, 5)
  );
  float f = fbm(field + r - vec2(0.0, uClimb * 0.45), 5);

  float aura = smoothstep(0.8, 0.0, dist + f * 0.3);
  aura = mix(aura, min(aura, 0.34 + 0.12 * f), uMarkMix);
  aura *= mix(1.0 - uFooting, 1.0, smoothstep(-0.75, -0.2, uv.y * uFootingScale + f * 0.12));

  vec3 color = mix(dark, uHalo, smoothstep(0.1, 0.6, aura));
  color = mix(color, uCore, smoothstep(0.5, 0.9, aura));
  color += uHalo * f * 0.1 * smoothstep(1.0, 0.2, dist);

  if (reach > 0.01) {
    float burning = smoothstep(0.1, 0.8, uLevel);
    vec2 at = uv - air.xy * 0.3 + r * mix(0.004, 0.04, burning) - vec2(0.0, 0.2);
    float edge = markDistance(at);
    float solid = smoothstep(0.022, -0.03, edge);
    float lick = 0.0;
    for (int i = 1; i <= 4; i++) {
      float rise = float(i) * 0.085;
      float below = markDistance(at + vec2(r.x * rise * 0.9, -rise));
      lick = max(lick, smoothstep(0.07, -0.05, below + f * 0.16) * (1.0 - float(i) * 0.17));
    }
    float glow = exp(-max(edge, 0.0) * 7.0);
    float crust = simplex(at * 9.0 + 4.0) * 0.5 + simplex(at * 23.0) * 0.28;
    float breath = 0.5 + 0.5 * sin(uTime * 1.7 + crust * 3.0 + at.y * 4.0);
    float coal = solid * (0.36 + 0.2 * crust + 0.16 * breath + smoothstep(0.03, -0.01, abs(edge + 0.02)) * 0.16);
    float blaze = max(solid * (0.84 + f * 0.42), lick * 0.66);
    float heat = mix(coal, blaze, burning) + air.z * 0.4 * solid;
    vec3 mark = mix(vec3(0.0), uHalo, smoothstep(0.06, 0.56, heat));
    mark = mix(mark, uCore, smoothstep(0.52, 0.92, heat));
    mark += uHalo * glow * mix(0.1, 0.24, burning);
    color = mix(color, max(color * mix(1.0, 0.55, glow * burning), mark), uMarkMix);
  }

  if (smoky > 0.01) {
    float plume = smoothstep(0.62, 0.0, abs(p.x + r.x * 0.3) * (1.1 - uv.y * 0.25));
    color += vec3(0.16, 0.155, 0.15) * uSmoke * plume * max(0.0, f + 0.28) * smoothstep(-1.1, 0.1, uv.y);
  }

  float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
  fragColor = vec4(color + (grain - 0.5) / 160.0, 1.0);
}
`;

export const sparkVertex = `#version 300 es
layout(location = 0) in vec4 aSpark;
uniform vec2 uResolution;
uniform vec2 uCenter;
uniform float uZoom;
uniform float uPixelRatio;
out float vLife;

void main() {
  vec2 at = aSpark.xy / uZoom + uCenter;
  at.x *= uResolution.y / uResolution.x;
  vLife = aSpark.z;
  gl_Position = vec4(at, 0.0, 1.0);
  gl_PointSize = aSpark.w * uPixelRatio * (0.55 + 0.45 * aSpark.z);
}
`;

export const sparkFragment = `#version 300 es
precision highp float;
uniform vec3 uHalo;
uniform vec3 uCore;
in float vLife;
out vec4 fragColor;

void main() {
  float radius = length(gl_PointCoord - 0.5) * 2.0;
  float body = smoothstep(0.5, 0.15, radius) + 0.35 * smoothstep(1.0, 0.0, radius);
  vec3 tint = mix(uHalo, uCore, smoothstep(0.45, 0.95, vLife));
  fragColor = vec4(tint * body * smoothstep(0.0, 0.35, vLife), 1.0);
}
`;
