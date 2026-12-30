export const BOOK_WIDTH = 320;

export const REST = { pitch: -12, yaw: 28 };

export const READING = { pitch: -14, yaw: -9 };

export const OPEN_ANGLE = 164;

const LIGHT = { x: 0.2, y: -0.52, z: 0.78 };

const radians = (degrees: number) => (degrees * Math.PI) / 180;

export const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

/** The turn nearest to `from` that shows the same side as `target`. */
export const nearestTurn = (target: number, from: number) =>
  target + Math.round((from - target) / 360) * 360;

/** How dark a face looks at a given book pose, as the opacity of a black film over it. */
export const faceShade = (
  normal: { x: number; y: number; z: number },
  yaw: number,
  pitch: number,
) => {
  const turn = radians(yaw);
  const tilt = radians(pitch);
  const x = normal.x * Math.cos(turn) + normal.z * Math.sin(turn);
  const depth = -normal.x * Math.sin(turn) + normal.z * Math.cos(turn);
  const y = normal.y * Math.cos(tilt) - depth * Math.sin(tilt);
  const z = normal.y * Math.sin(tilt) + depth * Math.cos(tilt);
  const facing = x * LIGHT.x + y * LIGHT.y + z * LIGHT.z;

  return clamp((0.62 - facing) * 0.14, 0, 0.18);
};

/** Which way the cover points once it has swung open by `angle` degrees. */
export const coverNormal = (angle: number) => ({
  x: -Math.sin(radians(angle)),
  y: 0,
  z: Math.cos(radians(angle)),
});

/** Cover angle that puts its free edge under the pointer, `travel` book widths from where it was. */
export const pullAngle = (from: number, travel: number) => {
  const reach = clamp(Math.cos(radians(from)) + travel, -1, 1);

  return clamp((Math.acos(reach) * 180) / Math.PI, 0, OPEN_ANGLE);
};
