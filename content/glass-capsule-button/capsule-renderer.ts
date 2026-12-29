export const RIPPLE_SLOTS = 4;

const vertexSource = `#version 300 es
void main() {
  vec2 corner = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(corner * 2.0 - 1.0, 0.0, 1.0);
}
`;

const fragmentSource = `#version 300 es
precision highp float;

uniform vec2 uCenter;
uniform float uRadius;
uniform float uLength;
uniform float uTime;
uniform float uHover;
uniform float uPress;
uniform float uSquash;
uniform vec2 uPointer;
uniform vec2 uLight;
uniform vec2 uArc;
uniform float uLit;
uniform vec3 uTint;
uniform float uCaustics;
uniform float uRefraction;
uniform vec4 uRipples[${RIPPLE_SLOTS}];

out vec4 outColor;

const float SPAN = 1.94;
const float TAU = 6.2831853;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
}

float speckle(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}

float capsule(vec2 p, vec2 size) {
  vec2 q = vec2(max(abs(p.x) - (size.x - size.y), 0.0), p.y);
  return length(q) - size.y;
}

float web(vec2 p, float t) {
  float v = sin(p.x * 4.0 + t) + sin((p.x - p.y) * 2.0 - t * 0.5) + sin((p.x + p.y) * 3.0 + t * 0.8);
  return pow(max(cos(v * 1.5), 0.0), 3.0);
}

vec3 backdrop(vec2 p) {
  float crest = 0.0;
  vec2 bend = vec2(0.0);

  for (int i = 0; i < ${RIPPLE_SLOTS}; i++) {
    vec4 ripple = uRipples[i];

    if (ripple.w > 0.001) {
      vec2 away = p - ripple.xy;
      float reach = length(away) + 0.0001;
      float lag = (reach - ripple.z) / (0.16 + ripple.z * 0.09);
      float ring = exp(-lag * lag) + 0.45 * exp(-pow(lag + 2.3, 2.0));
      crest += ring * ripple.w;
      bend += away / reach * ring * lag * ripple.w * 0.16;
    }
  }

  p += bend;
  float t = uTime * 0.15;
  vec3 color = mix(vec3(0.015, 0.015, 0.02), vec3(0.05, 0.08, 0.12),
    smoothstep(0.1, 0.9, noise(p * 1.5 + vec2(t, -t))));
  color = mix(color, vec3(0.12, 0.10, 0.08), smoothstep(0.4, 0.8, noise(p * 2.5 + vec2(t, -t))) * 0.4);

  float far = length(p * vec2(0.8, 1.0));
  vec2 drift = vec2(noise(p * 0.55 + 7.0), noise(p * 0.55 - 3.0 + t * 0.5)) - 0.5;
  float strands = web(p + drift * smoothstep(0.6, 2.4, far) * 2.2, uTime * 0.2);
  strands *= mix(1.0, 0.5 + 1.1 * noise(p * 0.7 + 21.0), smoothstep(0.8, 2.6, far));
  color += uTint * strands * 0.08 * uCaustics * (1.0 + crest * 7.0 + uLit * 0.6);
  color += uTint * crest * (0.14 + 0.1 * strands);
  color *= mix(1.0, 0.55, smoothstep(2.0, 5.4, far) * (1.0 - min(crest, 1.0) * 0.7));

  vec2 pool = p - uPointer / SPAN;
  color += uTint * exp(-dot(pool, pool) * 1.3) * uHover * (0.05 + strands * 0.14 * uCaustics);
  return color;
}

float dome(vec2 p, vec2 size) {
  float depth = -capsule(p, size);

  if (depth <= 0.0) {
    return 0.0;
  }

  float edge = smoothstep(0.0, size.y, depth);
  vec2 face = p / size;
  float belly = max(0.0, 1.0 - dot(face, face));
  float h = sin(edge * 1.570796) + belly * 0.15;
  h += (sin(length(p - uPointer) * 4.0 - uTime * 6.0) * 0.5 + 0.5) * 0.06 * uHover * edge;
  h -= uPress * 0.25 * belly;
  h += sin(uTime * 1.5) * 0.015 * edge;
  return h * size.y * 0.6;
}

float around(vec2 p, vec2 size) {
  float straight = size.x - size.y;
  float bow = 1.5707963 * size.y;
  float total = 4.0 * (straight + bow);
  float walk;

  if (abs(p.x) <= straight) {
    walk = p.y > 0.0 ? p.x : 2.0 * (straight + bow) - p.x;
  } else {
    float turn = atan(abs(p.x) - straight, p.y) * size.y;
    walk = p.x > 0.0 ? straight + turn : total - straight - turn;
  }

  return fract(walk / total);
}

void main() {
  vec2 p = (gl_FragCoord.xy - uCenter) / uRadius;
  float pixel = 1.0 / uRadius;
  vec2 size = vec2(uLength * (1.0 + 0.035 * uSquash), 1.0 - 0.13 * uSquash);

  vec2 toPointer = uPointer - p;
  float draw = smoothstep(6.0, 0.0, length(uPointer)) * uHover;
  vec2 pull = toPointer * exp(-length(toPointer) * 0.7) * 0.2 * draw;
  vec2 q = p - pull + (noise(p * 1.2 + uTime) - 0.5) * 0.06 * uHover;
  float d = capsule(q, size);

  vec3 behind = backdrop(p / SPAN);
  float grain = (speckle(gl_FragCoord.xy) - 0.5) * 0.025;
  float shade = exp(-max(capsule(p + vec2(0.0, 0.16), size), 0.0) * 3.2) * 0.35;
  behind *= 1.0 - shade;

  float arc = 0.0;

  if (uArc.y > 0.0 || uLit > 0.001) {
    float gap = fract(uArc.x - around(q, size));
    arc = uLit;

    if (uArc.y > 0.0) {
      float tail = 1.0 - smoothstep(max(uArc.y - 0.3, 0.0), uArc.y, gap);
      arc = max(max(tail * 0.75, exp(-min(gap, 1.0 - gap) * 42.0)), uLit);
    }
  }

  float halo = exp(-max(d, 0.0) * 5.0) * arc;
  behind += uTint * halo * 0.3;

  if (d > pixel * 1.5) {
    outColor = vec4(behind + grain, 1.0);
    return;
  }

  float e = 0.03;
  float center = dome(q, size);
  vec3 normal = normalize(vec3(
    center - dome(q + vec2(e, 0.0), size),
    center - dome(q + vec2(0.0, e), size),
    e * 2.0
  ));

  vec2 offset = normal.xy * 0.3 * uRefraction;
  float split = 0.05 * uRefraction;
  vec3 glass = vec3(
    backdrop(p / SPAN + offset * (1.0 + split)).r,
    backdrop(p / SPAN + offset).g,
    backdrop(p / SPAN + offset * (1.0 - split)).b
  );
  glass *= vec3(0.94, 0.96, 1.0);

  vec3 key = normalize(vec3(uLight + (uPointer - p) * 0.12 * uHover, 1.2));
  vec3 fill = normalize(vec3(-uLight * vec2(1.0, 0.5), 0.8));
  vec3 eye = vec3(0.0, 0.0, 1.0);
  glass += vec3(0.05, 0.08, 0.12) * max(dot(normal, key), 0.0);
  glass += vec3(1.0, 0.98, 0.95) * pow(max(dot(normal, normalize(key + eye)), 0.0), 90.0) * 1.2;
  glass += vec3(0.6, 0.7, 0.9) * pow(max(dot(normal, normalize(fill + eye)), 0.0), 40.0) * 0.4;

  float fresnel = pow(1.0 - max(normal.z, 0.0), 4.0);
  glass += vec3(0.8, 0.9, 1.0) * fresnel * 0.4;

  float inside = max(-d, 0.0);
  glass += uTint * arc * (exp(-inside * 5.0) * 0.55 + exp(-inside * 1.6) * 0.12);

  float cover = smoothstep(pixel * 1.5, 0.0, d);
  vec3 color = mix(behind, glass, cover);
  float line = smoothstep(max(0.05, pixel * 2.0), 0.0, abs(d)) * cover;
  color = mix(color, mix(vec3(1.0), uTint * 1.3 + 0.25, arc * 0.4), line * min(0.3 + fresnel * 0.6 + arc * 0.6, 1.0));
  outColor = vec4(color + grain, 1.0);
}
`;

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

  console.error("glass-capsule-button shader failed:", gl.getShaderInfoLog(shader));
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

export interface CapsuleFrame {
  centerX: number;
  centerY: number;
  radius: number;
  length: number;
  time: number;
  hover: number;
  press: number;
  squash: number;
  pointerX: number;
  pointerY: number;
  lightX: number;
  lightY: number;
  arcHead: number;
  arcTail: number;
  lit: number;
  tint: readonly [number, number, number];
  caustics: number;
  refraction: number;
  ripples: Float32Array;
}

export const createCapsuleRenderer = (canvas: HTMLCanvasElement) => {
  const gl = canvas.getContext("webgl2", {
    alpha: false,
    antialias: false,
    depth: false,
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
    arc: at("uArc"),
    caustics: at("uCaustics"),
    center: at("uCenter"),
    hover: at("uHover"),
    length: at("uLength"),
    light: at("uLight"),
    lit: at("uLit"),
    pointer: at("uPointer"),
    press: at("uPress"),
    radius: at("uRadius"),
    refraction: at("uRefraction"),
    ripples: at("uRipples"),
    squash: at("uSquash"),
    time: at("uTime"),
    tint: at("uTint"),
  };

  return {
    resize(width: number, height: number) {
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
        gl.viewport(0, 0, width, height);
      }
    },

    draw(frame: CapsuleFrame) {
      gl.uniform2f(uniforms.center, frame.centerX, frame.centerY);
      gl.uniform1f(uniforms.radius, frame.radius);
      gl.uniform1f(uniforms.length, frame.length);
      gl.uniform1f(uniforms.time, frame.time);
      gl.uniform1f(uniforms.hover, frame.hover);
      gl.uniform1f(uniforms.press, frame.press);
      gl.uniform1f(uniforms.squash, frame.squash);
      gl.uniform2f(uniforms.pointer, frame.pointerX, frame.pointerY);
      gl.uniform2f(uniforms.light, frame.lightX, frame.lightY);
      gl.uniform2f(uniforms.arc, frame.arcHead, frame.arcTail);
      gl.uniform1f(uniforms.lit, frame.lit);
      gl.uniform3f(uniforms.tint, ...frame.tint);
      gl.uniform1f(uniforms.caustics, frame.caustics);
      gl.uniform1f(uniforms.refraction, frame.refraction);
      gl.uniform4fv(uniforms.ripples, frame.ripples);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },

    dispose() {
      gl.deleteProgram(program);
    },
  };
};
