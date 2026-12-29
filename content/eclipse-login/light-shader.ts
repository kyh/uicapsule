export const VERTEX = `#version 300 es
in vec2 position;
void main() {
  gl_Position = vec4(position, 0.0, 1.0);
}`;

export const FRAGMENT = `#version 300 es
precision highp float;

uniform vec2 uResolution;
uniform vec2 uCenter;
uniform vec2 uPointer;
uniform vec3 uCore;
uniform vec3 uFringe;
uniform vec3 uBase;
uniform float uAlarm;
uniform float uBend;
uniform float uCharge;
uniform float uEdge;
uniform float uFlash;
uniform float uGlow;
uniform float uLight;
uniform float uPortrait;
uniform float uPulse;
uniform float uRadius;
uniform float uRing;
uniform float uTime;
uniform float uWave;
uniform float uWidth;

out vec4 outColor;

vec2 hash(vec2 p) {
  p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
  return -1.0 + 2.0 * fract(sin(p) * 43758.5453123);
}

float noise(vec2 p) {
  const float K1 = 0.366025404;
  const float K2 = 0.211324865;
  vec2 i = floor(p + (p.x + p.y) * K1);
  vec2 a = p - i + (i.x + i.y) * K2;
  vec2 o = a.x > a.y ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
  vec2 b = a - o + K2;
  vec2 c = a - 1.0 + 2.0 * K2;
  vec3 h = max(0.5 - vec3(dot(a, a), dot(b, b), dot(c, c)), 0.0);
  vec3 n = h * h * h * h * vec3(dot(a, hash(i)), dot(b, hash(i + o)), dot(c, hash(i + 1.0)));
  return dot(n, vec3(70.0));
}

float shell(vec2 p, float radius, float warp) {
  p.y += sin(p.x * 3.0 + uTime * 0.5) * warp;
  p.x += noise(p * 2.0 + uTime * 0.2) * warp * 0.5;
  return length(p - uCenter) - radius;
}

float turn(vec2 a, vec2 b) {
  return atan(a.x * b.y - a.y * b.x, dot(a, b));
}

void main() {
  vec2 st = gl_FragCoord.xy / uResolution.y;
  vec2 ray = st - uCenter;
  float angle = atan(ray.y, ray.x);

  vec2 aim = uPointer - uCenter;
  float reach = clamp(length(aim) - uRadius, -0.3, 0.2);
  float lean = turn(aim, ray);
  float pull = uBend * reach * exp(-lean * lean * 7.0);
  float shiver = uAlarm * 0.016 * sin(angle * 46.0 + uTime * 74.0) * sin(angle * 7.0 - uTime * 31.0);
  float radius = uRadius + pull + shiver;

  float calm = mix(1.0, 0.5, uCharge) * mix(1.0, 0.03, uRing);
  float warp = 0.1 * uWave * calm;
  float inner = shell(st, radius, warp);
  float outer = shell(st, radius + 0.02 * (1.0 - uRing), warp * 1.5);

  float tight = 1.0 + uCharge * 1.5 + uRing * 1.6;
  float core = exp(-(abs(inner) - 0.01 * uWidth) * 40.0 * tight / uWidth);
  float fringe = exp(-(abs(outer) - 0.04 * uWidth) * 15.0 * mix(1.0, tight, 0.55) / uWidth);

  float strandA = inner + 0.03 * sin(angle * 9.0 + uTime * 1.7) * noise(ray * 3.0 + uTime * 0.3);
  float strandB = inner - 0.045 * sin(angle * 6.0 - uTime * 1.3) * noise(ray * 2.4 - uTime * 0.25);
  float strands = (exp(-abs(strandA) * 210.0) + exp(-abs(strandB) * 210.0)) * uCharge * (1.0 - uRing);

  float comet = 1.0 + uPulse * (2.2 * pow(0.5 + 0.5 * cos(angle + uTime * 4.6), 5.0) - 0.4);
  core *= comet;
  fringe *= comet;

  float across = mix(st.x - uEdge + 1.0, 1.0, uPortrait);
  float wash = smoothstep(1.0, -0.2, across) * 0.37 * (sin(uTime) * 0.1 + 0.9);
  wash += uPortrait * smoothstep(0.0, -0.9, inner) * 0.12;
  wash *= 1.0 - uRing;

  vec2 heading = ray / max(length(ray), 0.0001);
  float beyond = max(inner, 0.0);
  float flares = 0.55 + 0.45 * noise(heading * 2.6 + uTime * 0.12) + 0.3 * noise(heading * 9.0 - uTime * 0.2);
  float corona = uRing * smoothstep(-0.004, 0.012, inner) * exp(-beyond * 5.5 / max(flares, 0.2)) * 0.75;
  float disc = mix(1.0, smoothstep(-0.035, 0.0, inner), uRing);
  float bead = length(ray - radius * vec2(0.707));
  float spark = uRing * exp(-bead * 22.0) * 1.4 + uFlash * exp(-bead * 5.0) * 1.2;
  float burst = uFlash * exp(-abs(inner) * 3.6);

  fringe = fringe * disc + corona;
  float hot = core * mix(1.0, disc, 0.6) + (spark + burst * 0.5) * mix(0.25, 1.0, disc) + strands * 0.8;
  float cold = fringe + burst * mix(0.4, 1.0, disc) + strands * 0.5;

  vec3 coreColor = mix(uCore, vec3(1.0, 0.72, 0.7), uAlarm);
  vec3 fringeColor = mix(uFringe, vec3(1.0, 0.1, 0.16), uAlarm);
  vec3 light = (coreColor * hot + fringeColor * (cold + wash)) * uGlow;
  vec3 exposed = 1.0 - exp(-light * 2.0);

  float darkAlpha = clamp((hot + cold + wash) * uGlow, 0.0, 1.0);
  float lightAlpha = clamp((hot * 1.5 + cold + wash * 0.5) * uGlow, 0.0, mix(0.6, 0.9, uAlarm));
  float alpha = mix(darkAlpha, lightAlpha, uLight);

  vec3 color = mix(uBase, exposed, alpha);
  color += hash(gl_FragCoord.xy + fract(uTime)).x * 0.7 / 255.0;
  outColor = vec4(color, 1.0);
}`;
