import { HEADS } from "./look";

export const rigVertex = `#version 300 es
void main() {
  vec2 corner = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(corner * 2.0 - 1.0, 0.0, 1.0);
}
`;

export const rigFragment = `#version 300 es
precision highp float;

uniform vec2 uSize;
uniform float uRatio;
uniform float uTime;
uniform float uHouse;
uniform float uHaze;
uniform float uRadius;
uniform vec4 uBeams[${HEADS}];
uniform vec4 uGels[${HEADS}];

out vec4 fragColor;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float drift(vec2 p) {
  vec2 cell = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(cell), hash(cell + vec2(1.0, 0.0)), f.x),
    mix(hash(cell + vec2(0.0, 1.0)), hash(cell + vec2(1.0, 1.0)), f.x),
    f.y
  );
}

void main() {
  vec2 at = vec2(gl_FragCoord.x, uSize.y * uRatio - gl_FragCoord.y) / uRatio;
  vec2 cloud = at / 190.0;
  float smoke = drift(cloud + vec2(uTime * 0.16, uTime * 0.05)) * 0.6
    + drift(cloud * 2.3 - vec2(uTime * 0.11, 0.0)) * 0.4;
  float haze = uHaze * (0.55 + 0.9 * smoke);

  vec3 light = vec3(0.0);
  vec3 tint = vec3(1.0);
  float white = 0.0;

  for (int i = 0; i < ${HEADS}; i++) {
    float level = uGels[i].a;

    if (level < 0.002) {
      continue;
    }

    vec2 lamp = uBeams[i].xy;
    vec2 mark = uBeams[i].zw;
    vec3 gel = uGels[i].rgb;
    vec2 throwLine = mark - lamp;
    float reach = length(throwLine);
    vec2 aim = throwLine / reach;
    vec2 from = at - lamp;
    float along = dot(from, aim);
    float across = abs(dot(from, vec2(-aim.y, aim.x)));
    float radius = uRadius;

    if (across > uRadius * 3.0 || along < -uRadius) {
      continue;
    }

    float wide = mix(7.0, radius, clamp(along / reach, 0.0, 1.2));
    float cone = smoothstep(1.0, 0.15, across / wide)
      * smoothstep(-2.0, 10.0, along)
      * smoothstep(reach + radius * 0.5, reach - radius * 0.6, along)
      * mix(1.0, 0.34, clamp(along / reach, 0.0, 1.0));

    vec2 pool = vec2(dot(at - mark, aim) / 1.12, across);
    float off = length(pool) / radius;
    float disc = smoothstep(1.04, 0.9, off) * (0.66 + 0.34 * smoothstep(1.0, 0.0, off));
    float spill = exp(-off * off * 0.7) * 0.3;

    float seen = level * (cone * haze * 0.6 + disc * 0.78 + spill * 0.6);
    light += gel * level * (cone * haze * 0.8 + disc * 0.62 + spill * 0.5);
    tint *= 1.0 - (1.0 - gel) * min(seen, 1.0) * 0.78;
    white += disc * level;
  }

  vec3 room = mix(vec3(0.03, 0.032, 0.04), vec3(0.953, 0.957, 0.965), uHouse);
  vec2 corner = (at / uSize - vec2(0.5, 0.42)) * vec2(1.0, 0.9);
  room *= 1.0 - dot(corner, corner) * mix(0.9, 0.12, uHouse);
  vec3 dark = room + (1.0 - room) * (1.0 - exp(-light * 2.1));
  vec3 bright = room * tint + min(white, 1.0) * 0.035 * tint;
  vec3 color = mix(dark, bright, smoothstep(0.0, 1.0, uHouse));
  fragColor = vec4(color + (hash(gl_FragCoord.xy) - 0.5) / 200.0, 1.0);
}
`;
