export type Vector = readonly [number, number, number];

export type Quaternion = readonly [number, number, number, number];

export const dot = (a: Vector, b: Vector) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

export const cross = (a: Vector, b: Vector) =>
  [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ] satisfies Vector;

export const scale = (a: Vector, by: number) => [a[0] * by, a[1] * by, a[2] * by] satisfies Vector;

export const add = (a: Vector, b: Vector) =>
  [a[0] + b[0], a[1] + b[1], a[2] + b[2]] satisfies Vector;

export const length = (a: Vector) => Math.hypot(a[0], a[1], a[2]);

export const normalize = (a: Vector) => scale(a, 1 / Math.max(length(a), 1e-9));

export const conjugate = (q: Quaternion) => [-q[0], -q[1], -q[2], q[3]] satisfies Quaternion;

export const multiply = (a: Quaternion, b: Quaternion) =>
  [
    a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
    a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
    a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
    a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
  ] satisfies Quaternion;

export const rotate = (q: Quaternion, v: Vector) => {
  const axis: Vector = [q[0], q[1], q[2]];
  const twice = scale(cross(axis, v), 2);

  return add(add(v, scale(twice, q[3])), cross(axis, twice));
};

/** The rotation of `vector` radians about its own direction. */
export const fromRotation = (vector: Vector) => {
  const angle = length(vector);
  const [x, y, z] = scale(vector, angle < 1e-6 ? 0.5 : Math.sin(angle / 2) / angle);
  const size = Math.hypot(x, y, z, Math.cos(angle / 2));

  return [x / size, y / size, z / size, Math.cos(angle / 2) / size] satisfies Quaternion;
};

/** Shortest way round from one direction to another, as an axis scaled by its angle. */
export const between = (from: Vector, to: Vector) => {
  const axis = cross(from, to);
  const sine = length(axis);
  const cosine = dot(from, to);

  if (sine < 1e-6) {
    return cosine > 0 ? ([0, 0, 0] satisfies Vector) : ([0, Math.PI, 0] satisfies Vector);
  }

  return scale(axis, Math.atan2(sine, cosine) / sine);
};

export const toMatrix = (q: Quaternion) => [
  ...rotate(q, [1, 0, 0]),
  ...rotate(q, [0, 1, 0]),
  ...rotate(q, [0, 0, 1]),
];
