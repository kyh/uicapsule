export const VERTEX_SHADER = `#version 300 es
void main() {
  vec2 corner = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(corner * 2.0 - 1.0, 0.0, 1.0);
}`;

const NOISE = `float hash(vec2 p) {
  p = fract(p * vec2(0.1031, 0.1030));
  p += dot(p, p.yx + 33.33);
  return fract((p.x + p.y) * p.x);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + 1.0), f.x),
    f.y
  );
}

float fbm(vec2 p) {
  return noise(p) * 0.55 + noise(p * 2.1 + 7.0) * 0.3 + noise(p * 4.3 + 19.0) * 0.15;
}`;

const STAMP = `vec4 art(vec2 p, float lod) {
  vec2 uv = p / uCover;
  if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) return vec4(0.0);
  return textureLod(uArt, uv, lod);
}

float relief(vec2 p) {
  vec4 near = art(p, 1.4);
  vec4 wide = art(p, 2.6);
  return near.r * 0.6 + wide.r * 0.4;
}

float groove(vec2 p) {
  vec4 near = art(p, 0.8);
  vec4 wide = art(p, 2.2);
  return near.g * 0.65 + wide.g * 0.35;
}`;

export const DIE_SHADER = `#version 300 es
precision highp float;

out vec4 outColor;

uniform sampler2D uArt;
uniform vec2 uResolution;
uniform vec2 uCover;

${STAMP}

void main() {
  vec2 p = gl_FragCoord.xy / uResolution * uCover;
  vec2 d = vec2(0.9, 0.0);
  vec2 sink = vec2(relief(p + d.xy) - relief(p - d.xy), relief(p + d.yx) - relief(p - d.yx));
  vec2 cut = vec2(groove(p + d.xy) - groove(p - d.xy), groove(p + d.yx) - groove(p - d.yx));
  outColor = vec4(sink, cut) * 0.5 + 0.5;
}`;

export const LINEN_SHADER = `#version 300 es
precision highp float;

out vec4 outColor;

uniform vec2 uResolution;
uniform vec2 uCover;
uniform float uPitch;

const float PI = 3.14159265;

${NOISE}

vec2 weave(vec2 p) {
  vec2 q = p / uPitch;
  q += 0.22 * vec2(noise(vec2(q.y * 0.11, q.x * 0.02)), noise(vec2(q.x * 0.11, q.y * 0.02)));
  vec2 id = floor(q);
  vec2 f = fract(q) - 0.5;
  float warpWidth = 0.4 + 0.13 * noise(vec2(id.x * 7.3, q.y * 0.16));
  float weftWidth = 0.4 + 0.15 * noise(vec2(id.y * 5.1 + 40.0, q.x * 0.13));
  float warp = sqrt(max(0.0, 1.0 - pow(f.x / warpWidth, 2.0)));
  float weft = sqrt(max(0.0, 1.0 - pow(f.y / weftWidth, 2.0)));
  float warpLift = 0.5 + 0.5 * sin(PI * (q.y + id.x));
  float weftLift = 0.5 + 0.5 * sin(PI * (q.x + id.y + 1.0));
  float a = warp * (0.32 + 0.68 * warpLift);
  float b = weft * (0.32 + 0.68 * weftLift);
  float strand = a > b ? hash(vec2(id.x, 3.0)) : hash(vec2(id.y, 91.0));
  float slub = a > b ? noise(vec2(id.x * 3.7, q.y * 0.09)) : noise(vec2(id.y * 2.9 + 60.0, q.x * 0.07));
  return vec2(max(a, b), strand * 0.55 + slub * 0.45);
}

void main() {
  vec2 p = vec2(gl_FragCoord.xy) / uResolution * uCover;
  float footprint = uCover.x / uResolution.x;
  float eps = max(footprint * 0.7, uPitch * 0.1);
  vec2 cloth = weave(p);
  vec2 slope = vec2(weave(p + vec2(eps, 0.0)).x, weave(p + vec2(0.0, eps)).x) - cloth.x;
  outColor = vec4(cloth, slope * uPitch / eps / 12.0 + 0.5);
}`;

export const FRAGMENT_SHADER = `#version 300 es
precision highp float;

out vec4 outColor;

uniform sampler2D uArt;
uniform sampler2D uLinen;
uniform sampler2D uDie;
uniform vec2 uResolution;
uniform float uScale;
uniform vec3 uBook;
#define uCover uBook.xy
uniform vec3 uSeal;
uniform vec2 uTilt;
uniform vec2 uLight;
uniform float uDepth;
uniform float uPressure;
uniform float uCoverage;
uniform float uPitch;
uniform float uWeave;
uniform float uDeboss;
uniform float uGlint;
uniform float uRings;
uniform vec3 uCloth;
uniform vec3 uInk[3];
uniform vec4 uWebs[5];
uniform float uReach;
uniform float uPunched;

const float PI = 3.14159265;
const float CAMERA = 1500.0;

${NOISE}
mat3 turn(vec2 tilt) {
  float cx = cos(tilt.x), sx = sin(tilt.x), cy = cos(tilt.y), sy = sin(tilt.y);
  return mat3(cy, 0.0, -sy, 0.0, 1.0, 0.0, sy, 0.0, cy)
    * mat3(1.0, 0.0, 0.0, 0.0, cx, sx, 0.0, -sx, cx);
}

vec4 linen(vec2 p) {
  vec4 baked = texture(uLinen, p / uBook.xy);
  return vec4(baked.xy, (baked.zw - 0.5) * 12.0);
}

${STAMP}

vec4 die(vec2 p) {
  return texture(uDie, p / uBook.xy) * 2.0 - 1.0;
}

float board(vec2 p) {
  float hinge = exp(-pow((p.x - 23.0) / 6.0, 2.0)) * 5.2;
  vec2 rim = min(p, uBook.xy - p);
  float edge = min(rim.x, rim.y);
  float bevel = 3.2 * pow(1.0 - clamp(edge / 5.0, 0.0, 1.0), 2.0);
  return -hinge - bevel;
}

float transferred(vec2 p, float mask, float cloth) {
  if (mask < 0.003) return 0.0;
  float grip = cloth * 0.55 + fbm(p * 0.055) * 0.75;
  float need = 1.28 - uCoverage * 1.36;
  return mask * smoothstep(need - 0.1, need + 0.1, grip);
}

vec3 studio(vec3 r, vec3 tint) {
  float key = smoothstep(0.1, 0.95, dot(r, normalize(vec3(uLight.x * 0.0016, uLight.y * 0.0016 + 0.25, 1.0))));
  float strip = smoothstep(0.16, 0.0, abs(r.x * 0.8 + r.y * 0.55 - uLight.x * 0.0011));
  float fill = 0.5 + 0.5 * r.y;
  return tint * (0.2 + 0.52 * key + 0.16 * fill) + mix(tint, vec3(1.0), 0.45) * strip * 0.55;
}

float stretched(vec3 n, vec3 h, vec3 t, vec2 spread) {
  vec3 b = normalize(cross(n, t));
  vec3 a = normalize(cross(b, n));
  float x = dot(h, a) / spread.x;
  float y = dot(h, b) / spread.y;
  float nh = max(dot(n, h), 0.0);
  return exp(-2.0 * (x * x + y * y) / (1.0 + nh)) * step(0.0, nh);
}

vec3 foil(vec3 position, vec3 n, vec3 grain, vec2 spread, vec3 view, vec3 tint, vec2 cell, float body) {
  vec3 light = normalize(vec3(uLight, 330.0) - position);
  vec3 h = normalize(light + view);
  vec3 r = reflect(-view, n);
  float streak = stretched(n, h, grain, spread);
  float core = stretched(n, h, grain, spread * 0.42);
  vec2 id = floor(cell);
  vec3 flake = normalize(n + vec3(hash(id) - 0.5, hash(id + 17.0) - 0.5, 0.0) * 0.72);
  vec2 seat = fract(cell) - 0.5 - 0.3 * (vec2(hash(id + 31.0), hash(id + 47.0)) - 0.5);
  float spark = pow(max(dot(flake, h), 0.0), 420.0) * step(0.55, hash(id + 5.0)) * smoothstep(0.34, 0.06, length(seat));
  vec3 hot = mix(tint, vec3(1.0, 0.97, 0.9), 0.55);
  return studio(r, tint) * body + (tint * 1.5 * streak + hot * 2.1 * core + hot * 2.6 * spark) * uGlint;
}

int webAt(float y) {
  for (int i = 0; i < 5; i++) {
    if (y > uWebs[i].x && y < uWebs[i].y) return i;
  }
  return -1;
}

vec3 inkOf(float y) {
  if (y > uWebs[1].x - 5.0 && y < uWebs[1].y + 20.0) return uInk[1];
  if (y > uWebs[3].x - 24.0 && y < uWebs[3].y + 5.0) return uInk[2];
  return uInk[0];
}

bool onFilm(vec2 p, int web) {
  float x = p.x - uWebs[web].z;
  return x > uBook.x * 0.5 - uReach && x < uBook.x * 0.5 + uReach;
}

vec3 shadeCover(vec2 p, vec3 position, vec3 view, mat3 pose, float footprint) {
  float detail = smoothstep(1.1, 2.4, uPitch / footprint) * uWeave;
  vec4 cloth = linen(p);
  vec4 ink = art(p, 0.0);
  float laid = transferred(p, ink.r, cloth.x);
  float bite = smoothstep(0.02, 0.5, max(uCoverage, uPressure));
  float sunk = relief(p) * bite;
  float cut = groove(p);
  float pressed = max(sunk, cut);
  float flatness = mix(1.0, 0.36, clamp(pressed, 0.0, 1.0));
  vec2 slope = cloth.zw * detail * flatness * 0.34;

  vec2 step2 = vec2(0.9, 0.0);
  vec4 stamped = die(p);
  slope -= (stamped.xy * bite * 0.62 + stamped.zw * 0.85) * uDeboss;
  slope += vec2(
    board(p + step2.xy) - board(p - step2.xy),
    board(p + step2.yx) - board(p - step2.yx)
  ) * 0.5;

  vec3 n = normalize(pose * vec3(-slope.x, slope.y, 1.0));
  vec3 toLight = vec3(uLight, 330.0) - position;
  float falloff = 1.0 / (1.0 + dot(toLight, toLight) * 0.0000052);
  float lamp = max(dot(n, normalize(toLight)), 0.0) * falloff;
  float sky = max(dot(n, normalize(vec3(-0.45, 0.62, 0.9))), 0.0);

  float tone = mix(1.0, 0.78 + 0.44 * cloth.y, detail);
  float gap = mix(1.0, 0.42 + 0.58 * smoothstep(0.05, 0.75, cloth.x), detail);
  vec3 fibre = mix(uCloth, uCloth * 1.35 + 0.01, smoothstep(0.62, 0.95, cloth.y) * 0.5 * detail);
  vec3 h = normalize(normalize(toLight) + view);
  float nap = pow(max(dot(n, h), 0.0), 9.0) * 0.16 * falloff;
  vec3 color = fibre * tone * gap * (0.2 + 0.5 * sky + 1.35 * lamp) + mix(uCloth, vec3(1.0), 0.25) * nap * gap;
  color *= 1.0 - 0.34 * clamp(cut, 0.0, 1.0) - 0.16 * clamp(sunk, 0.0, 1.0) * (1.0 - laid);
  color *= 1.0 - 0.3 * exp(-pow((p.x - 23.0) / 5.0, 2.0)) * 1.3;

  if (laid > 0.003) {
    vec2 arm = p - uSeal.xy;
    float radius = length(arm);
    bool isSeal = radius < uSeal.z + 2.0;
    vec3 tint = inkOf(p.y);
    vec3 grain = pose * normalize(vec3(1.0, 0.3, 0.0));
    vec2 spread = vec2(0.14, 0.5);
    vec3 m = n;

    if (isSeal) {
      vec2 around = vec2(-arm.y, -arm.x) / max(radius, 0.001);
      float phase = radius / uSeal.z * uRings * PI * 2.0;
      float ridge = pow(0.5 + 0.5 * cos(phase), 6.0);
      grain = pose * vec3(around, 0.0);
      spread = vec2(0.13, 0.62);
      vec3 flat_ = pose * vec3(0.0, 0.0, 1.0);
      m = normalize(mix(flat_, n, 0.3) + pose * vec3(arm.x, -arm.y, 0.0) / max(radius, 0.001) * sin(phase) * 0.12);
      tint *= 0.95 - 0.35 * ridge;
    }

    vec3 metal = foil(position, m, grain, spread, view, tint, p * 0.62, 0.68);

    if (isSeal) metal *= 0.74 - 0.26 * cos(radius / uSeal.z * uRings * PI * 2.0);

    float matte = (p.y > uWebs[3].x - 5.0 && p.y < uWebs[3].y + 5.0) ? 1.0 : 0.0;
    vec3 pigment = uInk[2] * (0.42 + 0.35 * sky + 0.75 * lamp) * mix(1.0, gap, 0.3);
    metal = mix(metal, pigment, matte) * mix(1.0, gap, 0.35);
    color = mix(color, metal, laid);
  }

  return color;
}

vec3 shadeEdge(vec3 q, vec3 n, vec3 local, mat3 pose) {
  vec3 world = pose * n;
  float lit = 0.35 + 0.65 * max(dot(world, normalize(vec3(uLight * 0.004, 1.0))), 0.0) + 0.2 * max(world.y, 0.0);
  float depth = uBook.z * 0.5 - abs(local.z);
  bool isSpine = n.x < -0.5;

  if (isSpine || depth < 6.0) {
    vec2 across = isSpine || abs(n.x) > 0.5 ? local.zy : local.xz;
    vec2 cloth = linen(across + 120.0).xy;
    return uCloth * (0.6 + 0.6 * cloth.x * uWeave) * lit;
  }

  float along = local.z;
  float leaves = 0.8 + 0.2 * noise(vec2(along * 2.6, dot(q.xy, vec2(0.004))));
  float tuck = smoothstep(6.0, 13.0, depth);
  return vec3(0.8, 0.74, 0.62) * leaves * mix(0.35, 1.0, tuck) * lit;
}

vec4 shadeFilm(vec2 p, vec3 position, vec3 view, mat3 pose, int web) {
  vec2 s = vec2(p.x - uWebs[web].z, p.y);
  float hole = 0.0;

  if (uPunched > 0.5) {
    vec2 origin = vec2(s.x, s.y);
    float mask = art(origin, 0.0).r;
    hole = transferred(origin, mask, linen(origin).x);
  }

  if (hole > 0.97) return vec4(0.0);

  float slack = 1.0 - uPressure;
  vec2 e = vec2(1.6, 0.0);
  vec2 c = s * vec2(0.008, 0.035);
  vec2 slope = vec2(
    fbm((s + e.xy) * vec2(0.008, 0.035)) - fbm(c),
    fbm((s + e.yx) * vec2(0.008, 0.035)) - fbm(c)
  ) * mix(1.6, 5.2, slack);
  float middle = (uWebs[web].x + uWebs[web].y) * 0.5;
  float half_ = (uWebs[web].y - uWebs[web].x) * 0.5;
  float curl = pow(abs(s.y - middle) / half_, 14.0) * sign(s.y - middle);
  slope.y -= curl * 0.5 * slack;

  float over = smoothstep(-6.0, 10.0, p.x) * smoothstep(uBook.x + 6.0, uBook.x - 10.0, p.x);
  float hug = uPressure * uPressure * over;
  float raised = relief(p);
  slope -= die(p).xy * hug * uDeboss * 1.1;
  slope += linen(p).zw * 0.1 * hug * uWeave;

  vec3 n = normalize(pose * vec3(-slope.x, slope.y, 1.0));
  vec3 tint = uInk[int(uWebs[web].w)];
  vec3 color;

  if (uWebs[web].w > 1.5) {
    float lit = max(dot(n, normalize(vec3(uLight, 330.0) - position)), 0.0);
    color = tint * (0.4 + 0.75 * lit) + 0.1 * studio(reflect(-view, n), vec3(0.6));
  } else {
    vec3 r = reflect(-view, n);
    float band = smoothstep(-0.5, 0.62, r.y + r.x * 0.35);
    color = foil(position, n, pose * vec3(1.0, 0.0, 0.0), vec2(0.42, 0.1), view, tint * 0.72, s * 0.62, mix(0.4, 1.12, band));
  }

  float heat = raised * hug;
  color += vec3(1.0, 0.33, 0.08) * heat * smoothstep(0.35, 1.0, uPressure) * 0.5;
  color *= 1.0 - 0.3 * uPressure * over * (1.0 - raised);
  vec2 inset = vec2(uReach - abs(s.x - uBook.x * 0.5), half_ - abs(s.y - middle));
  float edge = clamp(min(inset.x, inset.y) * uScale, 0.0, 1.0);
  return vec4(color, (1.0 - hole) * edge);
}

float softBox(vec2 p, vec2 size, float blur) {
  vec2 d = abs(p) - size;
  float sd = length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
  float t = clamp(0.5 - sd / (2.0 * blur), 0.0, 1.0);
  return t * t * (3.0 - 2.0 * t);
}

vec3 toScreen(vec3 color) {
  color = color / (1.0 + max(max(color.r, max(color.g, color.b)) - 0.75, 0.0) * 0.6);
  return pow(clamp(color, 0.0, 1.0), vec3(1.0 / 2.2));
}

void main() {
  vec2 pixel = (gl_FragCoord.xy - uResolution * 0.5) / uScale;
  vec3 eye = vec3(0.0, 0.0, CAMERA);
  vec3 ray = normalize(vec3(pixel, 0.0) - eye);
  mat3 pose = turn(uTilt);
  vec3 center = vec3(0.0, 0.0, -uDepth);
  vec3 o = (eye - center) * pose;
  vec3 d = ray * pose;
  vec3 half_ = uBook * 0.5;
  float footprint = 1.0 / uScale;

  vec3 toNear = (sign(-d) * half_ - o) / d;
  vec3 toFar = (-sign(-d) * half_ - o) / d;
  float tNear = max(max(toNear.x, toNear.y), toNear.z);
  float tFar = min(min(toFar.x, toFar.y), toFar.z);
  bool isHit = tNear < tFar;

  float lift = mix(13.0, 0.4, uPressure);
  float tFilm = (half_.z + lift - o.z) / d.z;
  vec3 film = o + d * tFilm;
  vec2 filmAt = vec2(film.x + half_.x, half_.y - film.y);
  int web = webAt(filmAt.y);
  vec4 sheet = vec4(0.0);

  if (web >= 0 && onFilm(filmAt, web)) {
    sheet = shadeFilm(filmAt, eye + ray * tFilm, -ray, pose, web);
  }

  vec4 color = vec4(0.0);

  if (sheet.a > 0.99) {
    outColor = vec4(toScreen(sheet.rgb), 1.0);
    return;
  }

  if (isHit) {
    vec3 local = o + d * tNear;
    vec3 position = eye + ray * tNear;
    vec3 body;
    float solid = 1.0;

    if (toNear.z >= toNear.x && toNear.z >= toNear.y) {
      vec2 p = vec2(local.x + half_.x, half_.y - local.y);
      body = shadeCover(p, position, -ray, pose, footprint);
      vec2 rim = min(p, uBook.xy - p);
      solid = clamp(min(rim.x, rim.y) * uScale + 0.25, 0.0, 1.0);
      vec2 fallen = p + vec2(-0.02 * uLight.x, 0.02 * uLight.y) * 0.6 - vec2(0.0, 7.0);
      int above = webAt(fallen.y);
      if (above >= 0 && onFilm(fallen, above)) body *= 0.5;
    } else {
      vec3 n = toNear.x > toNear.y ? vec3(-sign(d.x), 0.0, 0.0) : vec3(0.0, -sign(d.y), 0.0);
      body = shadeEdge(position, n, local, pose);
    }

    color = vec4(toScreen(body), mix(0.75, 1.0, solid));
  } else {
    vec2 ground = pixel;
    vec2 fallen = ground - vec2(-uLight.x * 0.045, -34.0 - uLight.y * 0.03);
    float wide = softBox(fallen, half_.xy * 0.96, 84.0) * 0.46;
    float close = softBox(ground - vec2(0.0, -9.0), half_.xy * 0.985, 20.0) * 0.4;
    color = vec4(0.0, 0.0, 0.0, 1.0 - (1.0 - wide) * (1.0 - close));
  }

  if (sheet.a > 0.0) {
    outColor = mix(vec4(color.rgb * color.a, color.a), vec4(toScreen(sheet.rgb), 1.0), sheet.a);
    return;
  }

  outColor = vec4(color.rgb * color.a, color.a);
}`;
