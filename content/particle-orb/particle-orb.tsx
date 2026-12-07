"use client";

import { useEffect, useRef } from "react";
import type { ComponentProps } from "react";
import * as THREE from "three";
import { cn } from "cn";

const noop = () => null;

const webGlNoise = `
vec3 mod289(vec3 x) {
  return x - floor(x * (1.0 / 289.0)) * 289.0;
}

vec4 mod289(vec4 x) {
  return x - floor(x * (1.0 / 289.0)) * 289.0;
}

vec4 permute(vec4 x) {
  return mod289(((x*34.0)+10.0)*x);
}

vec4 taylorInvSqrt(vec4 r)
{
  return 1.79284291400159 - 0.85373472095314 * r;
}

  float snoise(vec3 v)
  {
  const vec2  C = vec2(1.0/6.0, 1.0/3.0) ;
  const vec4  D = vec4(0.0, 0.5, 1.0, 2.0);

  // First corner
  vec3 i  = floor(v + dot(v, C.yyy) );
  vec3 x0 =   v - i + dot(i, C.xxx) ;

  // Other corners
  vec3 g = step(x0.yzx, x0.xyz);
  vec3 l = 1.0 - g;
  vec3 i1 = min( g.xyz, l.zxy );
  vec3 i2 = max( g.xyz, l.zxy );

  //   x0 = x0 - 0.0 + 0.0 * C.xxx;
  //   x1 = x0 - i1  + 1.0 * C.xxx;
  //   x2 = x0 - i2  + 2.0 * C.xxx;
  //   x3 = x0 - 1.0 + 3.0 * C.xxx;
  vec3 x1 = x0 - i1 + C.xxx;
  vec3 x2 = x0 - i2 + C.yyy; // 2.0*C.x = 1/3 = C.y
  vec3 x3 = x0 - D.yyy;      // -1.0+3.0*C.x = -0.5 = -D.y

  // Permutations
  i = mod289(i);
  vec4 p = permute( permute( permute(
              i.z + vec4(0.0, i1.z, i2.z, 1.0 ))
            + i.y + vec4(0.0, i1.y, i2.y, 1.0 ))
            + i.x + vec4(0.0, i1.x, i2.x, 1.0 ));

  // Gradients: 7x7 points over a square, mapped onto an octahedron.
  // The ring size 17*17 = 289 is close to a multiple of 49 (49*6 = 294)
  float n_ = 0.142857142857; // 1.0/7.0
  vec3  ns = n_ * D.wyz - D.xzx;

  vec4 j = p - 49.0 * floor(p * ns.z * ns.z);  //  mod(p,7*7)

  vec4 x_ = floor(j * ns.z);
  vec4 y_ = floor(j - 7.0 * x_ );    // mod(j,N)

  vec4 x = x_ *ns.x + ns.yyyy;
  vec4 y = y_ *ns.x + ns.yyyy;
  vec4 h = 1.0 - abs(x) - abs(y);

  vec4 b0 = vec4( x.xy, y.xy );
  vec4 b1 = vec4( x.zw, y.zw );

  //vec4 s0 = vec4(lessThan(b0,0.0))*2.0 - 1.0;
  //vec4 s1 = vec4(lessThan(b1,0.0))*2.0 - 1.0;
  vec4 s0 = floor(b0)*2.0 + 1.0;
  vec4 s1 = floor(b1)*2.0 + 1.0;
  vec4 sh = -step(h, vec4(0.0));

  vec4 a0 = b0.xzyw + s0.xzyw*sh.xxyy ;
  vec4 a1 = b1.xzyw + s1.xzyw*sh.zzww ;

  vec3 p0 = vec3(a0.xy,h.x);
  vec3 p1 = vec3(a0.zw,h.y);
  vec3 p2 = vec3(a1.xy,h.z);
  vec3 p3 = vec3(a1.zw,h.w);

  //Normalise gradients
  vec4 norm = taylorInvSqrt(vec4(dot(p0,p0), dot(p1,p1), dot(p2, p2), dot(p3,p3)));
  p0 *= norm.x;
  p1 *= norm.y;
  p2 *= norm.z;
  p3 *= norm.w;

  // Mix final noise value
  vec4 m = max(0.5 - vec4(dot(x0,x0), dot(x1,x1), dot(x2,x2), dot(x3,x3)), 0.0);
  m = m * m;
  return 105.0 * dot( m*m, vec4( dot(p0,x0), dot(p1,x1),
                                dot(p2,x2), dot(p3,x3) ) );
}
`;

const createDotTexture = (size = 32, color = "#FFFFFF") => {
  const radius = size * 0.5;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");

  if (!ctx) {
    throw new Error("2D canvas context not available");
  }

  ctx.beginPath();
  ctx.arc(radius, radius, radius, 0, 2 * Math.PI);
  ctx.fillStyle = color;
  ctx.fill();

  return new THREE.CanvasTexture(canvas);
};

/**
 * Props for the particle orb.
 * All fields are optional and fall back to the defaults below.
 */
export interface ParticleOrbProps {
  /** Dot color; dots blend additively, so overlaps glow brighter. @default "#101a88" */
  color?: string;
  /** Center color of the radial backdrop. @default "#060a33" */
  backgroundInner?: string;
  /** Edge color of the radial backdrop. @default "#000000" */
  backgroundOuter?: string;
  /** Sphere radius in scene units (camera sits at z = 3). @default 1.5 */
  radius?: number;
  /** Icosahedron subdivision level; higher means more, denser dots. @default 40 */
  detail?: number;
  /** Dot size where the noise is lowest. @default 0.01 */
  particleSizeMin?: number;
  /** Dot size where the noise is highest. @default 0.08 */
  particleSizeMax?: number;
  /** How far noise pushes dots before they snap back onto the sphere. @default 0.4 */
  noiseStrength?: number;
  /** Spatial frequency multiplier of the noise field. @default 1 */
  noiseScale?: number;
  /** Speed at which the noise field drifts. @default 1 */
  flowSpeed?: number;
  /** Spin around the vertical axis in radians per second. @default 0.2 */
  rotationSpeed?: number;
}

const defaults: Required<ParticleOrbProps> = {
  backgroundInner: "#060a33",
  backgroundOuter: "#000000",
  color: "#101a88",
  detail: 40,
  flowSpeed: 1,
  noiseScale: 1,
  noiseStrength: 0.4,
  particleSizeMax: 0.08,
  particleSizeMin: 0.01,
  radius: 1.5,
  rotationSpeed: 0.2,
};

const createUniforms = () => ({
  noiseScale: { value: defaults.noiseScale },
  noiseStrength: { value: defaults.noiseStrength },
  particleSizeMax: { value: defaults.particleSizeMax },
  particleSizeMin: { value: defaults.particleSizeMin },
  radius: { value: defaults.radius },
  time: { value: 0 },
});

const setupPointsShader = (
  material: THREE.PointsMaterial,
  uniforms: ReturnType<typeof createUniforms>,
) => {
  material.onBeforeCompile = (shader: THREE.WebGLProgramParametersWithUniforms) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = `${
      webGlNoise
    }\nuniform float time;\nuniform float radius;\nuniform float particleSizeMin;\nuniform float particleSizeMax;\nuniform float noiseStrength;\nuniform float noiseScale;\n${
      shader.vertexShader
    }`;
    shader.vertexShader = shader.vertexShader.replace(
      "#include <begin_vertex>",
      `
          vec3 p = position;
          float n = snoise( vec3( p.x*.6*noiseScale + time*0.2, p.y*0.4*noiseScale + time*0.3, p.z*.2*noiseScale + time*0.2) );
          p += n * noiseStrength;

          float l = radius / length(p);
          p *= l;
          float s = mix(particleSizeMin, particleSizeMax, n);
          vec3 transformed = vec3( p.x, p.y, p.z );
        `,
    );
    shader.vertexShader = shader.vertexShader.replace("gl_PointSize = size;", "gl_PointSize = s;");
  };
};

/**
 * Noise-displaced particle sphere: an icosahedron's vertices drawn as additive dots,
 * pushed through 3D simplex noise in the vertex shader and pulled back onto the sphere.
 * Every prop updates live; `detail` rebuilds only the geometry.
 *
 * @example
 * ```tsx
 * <ParticleOrb />
 * <ParticleOrb color="#ff3366" rotationSpeed={0.5} />
 * ```
 */
export const ParticleOrb = ({
  backgroundInner = defaults.backgroundInner,
  backgroundOuter = defaults.backgroundOuter,
  color = defaults.color,
  detail = defaults.detail,
  flowSpeed = defaults.flowSpeed,
  noiseScale = defaults.noiseScale,
  noiseStrength = defaults.noiseStrength,
  particleSizeMax = defaults.particleSizeMax,
  particleSizeMin = defaults.particleSizeMin,
  radius = defaults.radius,
  rotationSpeed = defaults.rotationSpeed,
  className,
  style,
  ...props
}: ParticleOrbProps & Omit<ComponentProps<"div">, keyof ParticleOrbProps | "ref" | "children">) => {
  const rootRef = useRef<HTMLDivElement>(null);
  const pointsRef = useRef<THREE.Points | null>(null);

  const liveRef = useRef({
    color,
    flowSpeed,
    noiseScale,
    noiseStrength,
    particleSizeMax,
    particleSizeMin,
    radius,
    rotationSpeed,
  });

  useEffect(() => {
    liveRef.current = {
      color,
      flowSpeed,
      noiseScale,
      noiseStrength,
      particleSizeMax,
      particleSizeMin,
      radius,
      rotationSpeed,
    };
  }, [
    color,
    flowSpeed,
    noiseScale,
    noiseStrength,
    particleSizeMax,
    particleSizeMin,
    radius,
    rotationSpeed,
  ]);

  useEffect(() => {
    const container = rootRef.current;

    if (!container) {
      return noop;
    }

    const scene = new THREE.Scene();

    const getSize = () => ({
      height: container.clientHeight,
      width: container.clientWidth,
    });

    const { width: initialWidth, height: initialHeight } = getSize();

    const camera = new THREE.PerspectiveCamera(75, initialWidth / initialHeight, 0.1, 1000);
    camera.position.z = 3;

    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setPixelRatio(window.devicePixelRatio);
    renderer.setSize(initialWidth, initialHeight);
    container.append(renderer.domElement);

    const texture = createDotTexture(32, "#FFFFFF");

    const material = new THREE.PointsMaterial({
      blending: THREE.AdditiveBlending,
      depthTest: false,
      map: texture,
    });

    const uniforms = createUniforms();
    setupPointsShader(material, uniforms);

    const points = new THREE.Points(new THREE.BufferGeometry(), material);
    pointsRef.current = points;
    scene.add(points);

    let animationFrameId = 0;
    let lastTime: number | null = null;
    let flow = 0;
    let rotation = 0;

    const animate = (timeMs: number) => {
      const dt = lastTime === null ? 0 : Math.min((timeMs - lastTime) * 0.001, 0.1);
      lastTime = timeMs;
      flow += dt * liveRef.current.flowSpeed;
      rotation += dt * liveRef.current.rotationSpeed;

      material.color.set(liveRef.current.color);
      uniforms.time.value = flow;
      uniforms.radius.value = liveRef.current.radius;
      uniforms.particleSizeMin.value = liveRef.current.particleSizeMin;
      uniforms.particleSizeMax.value = liveRef.current.particleSizeMax;
      uniforms.noiseStrength.value = liveRef.current.noiseStrength;
      uniforms.noiseScale.value = liveRef.current.noiseScale;
      points.rotation.set(0, rotation, 0);

      renderer.render(scene, camera);
      animationFrameId = requestAnimationFrame(animate);
    };

    animationFrameId = requestAnimationFrame(animate);

    const resizeObserver = new ResizeObserver(() => {
      const { width, height } = getSize();
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height);
    });

    resizeObserver.observe(container);

    return () => {
      cancelAnimationFrame(animationFrameId);
      resizeObserver.disconnect();
      scene.remove(points);
      pointsRef.current = null;
      points.geometry.dispose();
      material.dispose();
      texture.dispose();
      renderer.dispose();

      if (renderer.domElement.parentElement === container) {
        renderer.domElement.remove();
      }
    };
  }, []);

  const subdivisions = Math.max(1, Math.round(detail));

  useEffect(() => {
    const points = pointsRef.current;

    if (!points) {
      return noop;
    }

    const geometry = new THREE.IcosahedronGeometry(1, subdivisions);
    points.geometry.dispose();
    points.geometry = geometry;

    return () => {
      geometry.dispose();
    };
  }, [subdivisions]);

  return (
    <div
      data-slot="particle-orb"
      className={cn("h-full w-full", className)}
      style={{
        background: `radial-gradient(circle farthest-corner, ${backgroundInner}, ${backgroundOuter})`,
        ...style,
      }}
      {...props}
      ref={rootRef}
    />
  );
};
