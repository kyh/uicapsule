export const GRID = 64;
export const MAP_EXTENT = 2.2;
export const ORB_RADIUS = 1.2;

const CELL = (MAP_EXTENT * 2) / (GRID - 1);
const STEP = 1 / 120;
const MAX_STEPS = 10;
const TENSION_GAIN = 6;
const CONTACT_SIGMA = 0.24;

export interface OrbMaterial {
  tension: number;
  viscosity: number;
  softness: number;
  drift: number;
}

export interface Point {
  x: number;
  y: number;
}

interface Spring {
  value: number;
  velocity: number;
}

const createSpring = () => ({ value: 0, velocity: 0 });

const advanceSpring = (spring: Spring, target: number, stiffness: number, damping: number) => {
  spring.velocity += ((target - spring.value) * stiffness - spring.velocity * damping) * STEP;
  spring.value += spring.velocity * STEP;
};

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export const isOnOrb = (point: Point) => Math.hypot(point.x, point.y) < ORB_RADIUS * 1.08;

const createSponge = () =>
  Float32Array.from({ length: GRID * GRID }, (_, index) => {
    const x = (index % GRID) * CELL - MAP_EXTENT;
    const y = Math.floor(index / GRID) * CELL - MAP_EXTENT;
    const past = clamp((Math.hypot(x, y) - 1.75) / (MAP_EXTENT - 1.75), 0, 1);

    return 1 - past * past * 0.35;
  });

export const createOrbSimulation = () => {
  const height = new Float32Array(GRID * GRID);
  const velocity = new Float32Array(GRID * GRID);
  const sponge = createSponge();
  const offsetX = createSpring();
  const offsetY = createSpring();
  const stretchA = createSpring();
  const stretchB = createSpring();
  const flatten = createSpring();
  const spin = { x: 0, y: 0, z: 0 };
  const orientation = { w: 1, x: 0, y: 0, z: 0 };
  const pointer = { x: 0, y: 0 };
  const grab = { x: 0, y: 0 };
  let pressed = false;
  let hovering = false;
  let carry = 0;
  let strain = 0;

  const toMap = (point: Point) => {
    const x = point.x - offsetX.value;
    const y = point.y - offsetY.value;
    const distance = Math.hypot(x, y);

    if (distance < 0.0001) {
      return { x: 0, y: 0 };
    }

    const angle = Math.asin(Math.min(distance / (ORB_RADIUS * (1 + flatten.value)), 0.995));

    return { x: (x / distance) * angle, y: (y / distance) * angle };
  };

  const eachContactCell = (point: Point, visit: (index: number, weight: number) => void) => {
    const reach = CONTACT_SIGMA * 2.6;
    const minX = clamp(Math.floor((point.x - reach + MAP_EXTENT) / CELL), 1, GRID - 2);
    const maxX = clamp(Math.ceil((point.x + reach + MAP_EXTENT) / CELL), 1, GRID - 2);
    const minY = clamp(Math.floor((point.y - reach + MAP_EXTENT) / CELL), 1, GRID - 2);
    const maxY = clamp(Math.ceil((point.y + reach + MAP_EXTENT) / CELL), 1, GRID - 2);

    for (let row = minY; row <= maxY; row += 1) {
      for (let column = minX; column <= maxX; column += 1) {
        const dx = column * CELL - MAP_EXTENT - point.x;
        const dy = row * CELL - MAP_EXTENT - point.y;
        const weight = Math.exp(-(dx * dx + dy * dy) / (2 * CONTACT_SIGMA * CONTACT_SIGMA));
        visit(row * GRID + column, weight);
      }
    }
  };

  const stepSurface = (material: OrbMaterial) => {
    const pull = (material.tension * 5) / (CELL * CELL);
    const smoothing = 0.02 / (CELL * CELL);
    const drag = 0.4 + material.viscosity * 4;
    let slopeSum = 0;

    for (let row = 1; row < GRID - 1; row += 1) {
      for (let column = 1; column < GRID - 1; column += 1) {
        const i = row * GRID + column;
        const here = height[i] ?? 0;
        const speed = velocity[i] ?? 0;
        const right = height[i + 1] ?? 0;
        const above = height[i + GRID] ?? 0;
        const bend = right + (height[i - 1] ?? 0) + above + (height[i - GRID] ?? 0) - here * 4;

        const shear =
          (velocity[i + 1] ?? 0) +
          (velocity[i - 1] ?? 0) +
          (velocity[i + GRID] ?? 0) +
          (velocity[i - GRID] ?? 0) -
          speed * 4;

        velocity[i] =
          (speed + (bend * pull + shear * smoothing - here * 9 - speed * drag) * STEP) *
          (sponge[i] ?? 1);
        slopeSum += (right - here) ** 2 + (above - here) ** 2;
      }
    }

    for (let i = 0; i < height.length; i += 1) {
      height[i] = (height[i] ?? 0) + (velocity[i] ?? 0) * STEP;
    }

    strain = slopeSum / (CELL * CELL * GRID * GRID);
  };

  const stepContact = (material: OrbMaterial) => {
    if (!pressed && !(hovering && isOnOrb(pointer))) {
      return;
    }

    const level = (pressed ? -0.24 : 0.09) * material.softness;
    const grip = pressed ? 420 : 90;
    eachContactCell(toMap(pointer), (index, weight) => {
      const target = level * weight;
      velocity[index] =
        (velocity[index] ?? 0) + (target - (height[index] ?? 0)) * weight * grip * STEP;
    });
  };

  const stepBody = (material: OrbMaterial) => {
    const stiffness = 60 + material.tension * 90;
    const damping = 1.6 + material.viscosity * 9;
    const pullX = pressed ? pointer.x - grab.x : 0;
    const pullY = pressed ? pointer.y - grab.y : 0;
    const distance = Math.hypot(pullX, pullY);
    const give = (0.42 * material.softness) / (1 + distance * 0.7);
    advanceSpring(offsetX, pullX * give, stiffness, damping * 1.4);
    advanceSpring(offsetY, pullY * give, stiffness, damping * 1.4);

    const lean = Math.hypot(offsetX.value, offsetY.value) + 0.0001;
    const leanA = (offsetX.value ** 2 - offsetY.value ** 2) / lean;
    const leanB = (2 * offsetX.value * offsetY.value) / lean;
    advanceSpring(stretchA, leanA * 0.55, stiffness * 1.7, damping);
    advanceSpring(stretchB, leanB * 0.55, stiffness * 1.7, damping);
    advanceSpring(flatten, pressed ? 0.07 * material.softness : 0, stiffness * 2.2, damping);
  };

  const stepSpin = (material: OrbMaterial) => {
    const keep = Math.exp(-(0.35 + material.viscosity * 1.8) * STEP);
    spin.x *= keep;
    spin.y *= keep;
    spin.z *= keep;
    const half = STEP / 2;
    const { w, x, y, z } = orientation;
    const rx = spin.x + 0.004 * material.drift;
    const ry = spin.y + 0.012 * material.drift;
    const rz = spin.z;
    const nw = w - half * (rx * x + ry * y + rz * z);
    const nx = x + half * (rx * w + ry * z - rz * y);
    const ny = y + half * (ry * w + rz * x - rx * z);
    const nz = z + half * (rz * w + rx * y - ry * x);
    const length = Math.hypot(nw, nx, ny, nz);
    orientation.w = nw / length;
    orientation.x = nx / length;
    orientation.y = ny / length;
    orientation.z = nz / length;
  };

  return {
    height,

    press(point: Point, softness: number) {
      pressed = true;
      pointer.x = point.x;
      pointer.y = point.y;
      grab.x = point.x - offsetX.value;
      grab.y = point.y - offsetY.value;
      flatten.velocity += 0.5 * softness;
      eachContactCell(toMap(point), (index, weight) => {
        velocity[index] = (velocity[index] ?? 0) - 5 * softness * weight;
      });
    },

    drag(point: Point) {
      const dx = point.x - pointer.x;
      const dy = point.y - pointer.y;
      pointer.x = point.x;
      pointer.y = point.y;

      if (!pressed) {
        return;
      }

      spin.x = clamp(spin.x - dy * 0.8, -3, 3);
      spin.y = clamp(spin.y + dx * 0.8, -3, 3);
      spin.z = clamp(spin.z + (point.x * dy - point.y * dx) * 0.5, -3, 3);
    },

    hover(active: boolean) {
      hovering = active;
    },

    release() {
      pressed = false;
    },

    advance(seconds: number, material: OrbMaterial) {
      carry = Math.min(carry + seconds, STEP * MAX_STEPS);

      while (carry >= STEP) {
        stepContact(material);
        stepSurface(material);
        stepBody(material);
        stepSpin(material);
        carry -= STEP;
      }
    },

    read(material: OrbMaterial) {
      return {
        flatten: flatten.value,
        offsetX: offsetX.value,
        offsetY: offsetY.value,
        orientation,
        strain,
        stretchA: stretchA.value,
        stretchB: stretchB.value,
        tension: material.tension * (1 + strain * TENSION_GAIN),
        vorticity:
          2 * Math.hypot(spin.x + 0.004 * material.drift, spin.y + 0.012 * material.drift, spin.z),
      };
    },
  };
};

export type OrbReading = ReturnType<ReturnType<typeof createOrbSimulation>["read"]>;
