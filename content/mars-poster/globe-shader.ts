export const MARKS = 8;

export const VERTEX = `
attribute vec2 corner;
varying vec2 at;
void main() {
  at = corner;
  gl_Position = vec4(corner, 0.0, 1.0);
}
`;

export const FRAGMENT = `
#extension GL_OES_standard_derivatives : enable
precision highp float;

varying vec2 at;
uniform float reach;
uniform float distance3;
uniform mat3 surface;
uniform float scale;
uniform float density;
uniform float green;
uniform float marksOn;
uniform float cell;
uniform vec3 paper;
uniform vec3 rust;
uniform vec3 forest;
uniform vec3 ink;
uniform vec3 pole;
uniform vec4 marks[${MARKS}];
uniform float kinds[${MARKS}];

vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 permute(vec4 x) { return mod289(((x * 34.0) + 1.0) * x); }

float snoise(vec3 v) {
  const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
  const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
  vec3 i = floor(v + dot(v, C.yyy));
  vec3 x0 = v - i + dot(i, C.xxx);
  vec3 g = step(x0.yzx, x0.xyz);
  vec3 l = 1.0 - g;
  vec3 i1 = min(g.xyz, l.zxy);
  vec3 i2 = max(g.xyz, l.zxy);
  vec3 x1 = x0 - i1 + C.xxx;
  vec3 x2 = x0 - i2 + C.yyy;
  vec3 x3 = x0 - D.yyy;
  i = mod289(i);
  vec4 p = permute(permute(permute(
    i.z + vec4(0.0, i1.z, i2.z, 1.0)) + i.y + vec4(0.0, i1.y, i2.y, 1.0)) + i.x + vec4(0.0, i1.x, i2.x, 1.0));
  vec3 ns = 0.142857142857 * D.wyz - D.xzx;
  vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
  vec4 x_ = floor(j * ns.z);
  vec4 y_ = floor(j - 7.0 * x_);
  vec4 x = x_ * ns.x + ns.yyyy;
  vec4 y = y_ * ns.x + ns.yyyy;
  vec4 h = 1.0 - abs(x) - abs(y);
  vec4 b0 = vec4(x.xy, y.xy);
  vec4 b1 = vec4(x.zw, y.zw);
  vec4 s0 = floor(b0) * 2.0 + 1.0;
  vec4 s1 = floor(b1) * 2.0 + 1.0;
  vec4 sh = -step(h, vec4(0.0));
  vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
  vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
  vec3 p0 = vec3(a0.xy, h.x);
  vec3 p1 = vec3(a0.zw, h.y);
  vec3 p2 = vec3(a1.xy, h.z);
  vec3 p3 = vec3(a1.zw, h.w);
  vec4 norm = 1.79284291400159 - 0.85373472095314 * vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3));
  p0 *= norm.x;
  p1 *= norm.y;
  p2 *= norm.z;
  p3 *= norm.w;
  vec4 m = max(0.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
  m = m * m;
  return 42.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
}

float landform(float kind, vec2 local, float near) {
  float angle = atan(local.y, local.x);
  if (kind < 0.5) {
    float bend = 0.05 * sin(local.x * 9.0) + 0.025 * sin(local.x * 23.0 + 1.0);
    float width = 0.1 * (1.0 - local.x * local.x) + 0.02 * sin(local.x * 31.0);
    return (width - abs(local.y + bend)) * 6.0;
  }
  if (kind < 1.5) {
    return 0.42 * cos(near * 19.0 + 0.35 * sin(angle * 3.0));
  }
  if (kind < 2.5) {
    return 0.4 * sin(local.y * 26.0 + 1.4 * sin(local.x * 5.0));
  }
  if (kind < 3.5) {
    float rim = 0.17 - abs(near - 0.68 - 0.04 * sin(angle * 5.0));
    return max(rim, 0.2 - near) * 4.0;
  }
  float shore = 0.1 - abs(near - 0.82 - 0.05 * sin(angle * 4.0 + 1.0));
  return max(shore, 0.3 + 0.06 * sin(angle * 3.0) - near) * 4.0;
}

void main() {
  vec2 screen = at * reach;
  float edge = length(screen);
  float soft = fwidth(edge);
  float cover = 1.0 - smoothstep(1.0 - soft, 1.0, edge);
  if (cover <= 0.0) {
    gl_FragColor = vec4(0.0);
    return;
  }

  vec2 inside = screen * min(1.0, 0.9995 / max(edge, 0.0001));
  float tangent = 1.0 / sqrt(distance3 * distance3 - 1.0);
  vec3 ray = normalize(vec3(inside * tangent, -1.0));
  float along = -distance3 * ray.z;
  float under = max(along * along - distance3 * distance3 + 1.0, 0.0);
  vec3 hit = vec3(0.0, 0.0, distance3) + ray * (along - sqrt(under));
  vec3 ground = surface * hit;

  float turn = 0.023;
  vec3 seed = ground * 3.5 * scale + vec3(0.0, 0.0, -12.0);
  seed = vec3(cos(turn) * seed.x - sin(turn) * seed.z, seed.y, sin(turn) * seed.x + cos(turn) * seed.z);
  float level = snoise(seed * 2.5) + density;
  float drift = snoise(ground * 2.2);

  for (int index = 0; index < ${MARKS}; index += 1) {
    vec4 mark = marks[index];
    float facing = dot(ground, mark.xyz);
    if (facing > 0.7) {
      vec3 east = normalize(cross(pole, mark.xyz));
      vec3 north = cross(mark.xyz, east);
      vec2 local = vec2(dot(ground, east), dot(ground, north)) / mark.w;
      float near = length(local);
      vec2 stretched = kinds[index] < 0.5 ? local * vec2(1.0, 3.4) : local;
      float inFront = (1.0 - smoothstep(0.86, 1.04, length(stretched) + 0.06 * drift)) * marksOn;
      level = mix(level, 0.1 + landform(kinds[index], local, near), inFront);
    }
  }

  float width = max(fwidth(level), 0.0001) * 0.75;
  float land = smoothstep(0.1 - width, 0.1 + width, level);
  float light = dot(hit, vec3(0.57735));
  float shore = fwidth(light) * 0.75;
  float line = mix(0.2, 1.25, green) + drift * 0.3 * green * (1.0 - green) * 4.0;
  vec3 raised = mix(forest, rust, smoothstep(line - shore, line + shore, light));
  vec3 flatland = mix(mix(paper, ink, 0.1), paper, smoothstep(-0.2 - shore, -0.2 + shore, light));
  vec3 color = mix(paper, mix(flatland, raised, land), 0.9);

  if (hit.z < 0.3 && mod(gl_FragCoord.x + gl_FragCoord.y, 4.0 * cell) < 2.0 * cell) {
    color = ink;
  }

  gl_FragColor = vec4(color * cover, cover);
}
`;
