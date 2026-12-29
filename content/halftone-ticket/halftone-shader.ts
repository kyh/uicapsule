export const VERTEX_SOURCE = `
attribute vec2 a_corner;

void main() {
  gl_Position = vec4(a_corner, 0.0, 1.0);
}
`;

export const FRAGMENT_SOURCE = `
precision highp float;

uniform vec2 u_resolution;
uniform vec2 u_grid;
uniform vec2 u_clear;
uniform vec3 u_ink;
uniform float u_phase;
uniform float u_grain;
uniform float u_density;
uniform float u_dot;
uniform float u_clearing;
uniform sampler2D u_ripples;

vec3 permute(vec3 x) {
  return mod((x * 34.0 + 1.0) * x, 289.0);
}

float simplex(vec2 v) {
  const vec4 C = vec4(0.211324865405187, 0.366025403784439, -0.577350269189626, 0.024390243902439);
  vec2 i = floor(v + dot(v, C.yy));
  vec2 x0 = v - i + dot(i, C.xx);
  vec2 i1 = x0.x > x0.y ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
  vec4 x12 = x0.xyxy + C.xxzz;
  x12.xy -= i1;
  i = mod(i, 289.0);
  vec3 p = permute(permute(i.y + vec3(0.0, i1.y, 1.0)) + i.x + vec3(0.0, i1.x, 1.0));
  vec3 m = max(0.5 - vec3(dot(x0, x0), dot(x12.xy, x12.xy), dot(x12.zw, x12.zw)), 0.0);
  m = m * m;
  m = m * m;
  vec3 x = 2.0 * fract(p * C.www) - 1.0;
  vec3 h = abs(x) - 0.5;
  vec3 a0 = x - floor(x + 0.5);
  m *= 1.79284291400159 - 0.85373472095314 * (a0 * a0 + h * h);
  vec3 g;
  g.x = a0.x * x0.x + h.x * x0.y;
  g.yz = a0.yz * x12.xz + h.yz * x12.yw;
  return 130.0 * dot(m, g);
}

void main() {
  float cell = u_resolution.y / u_grid.y;
  vec2 spot = gl_FragCoord.xy / cell;
  vec2 id = floor(spot);
  vec2 local = fract(spot) - 0.5;

  float field = simplex(id * u_grain + vec2(u_phase, u_phase * 0.3)) * 0.5 + 0.5 + u_density;
  float ripple = texture2D(u_ripples, (id + 0.5) / u_grid).r * 2.0 - 1.0;
  field += abs(ripple) < 0.012 ? 0.0 : ripple * 0.9;

  vec2 corner = vec2(id.x + 0.5, u_grid.y - id.y - 0.5) / u_clear;
  corner *= corner;
  field -= u_clearing * (1.0 - smoothstep(0.6, 1.3, dot(corner, corner)));

  float radius = smoothstep(0.3, 0.7, field) * u_dot;
  float edge = max(0.06, 0.7 / cell);
  float alpha = (1.0 - smoothstep(radius - edge, radius + edge, length(local))) * 0.9;

  gl_FragColor = vec4(u_ink * alpha, alpha);
}
`;
