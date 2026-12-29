export const HOLE_PITCH = 10;
export const MAX_ANGLE = 9;

const SNAP_GAP = 6;
const BRIDGE_HALF = 2.6;

export interface Seam {
  /** Length of the perforation in pixels. */
  length: number;
  /** True when the stub hangs below the art instead of beside it. */
  stacked: boolean;
}

const toRadians = (degrees: number) => (degrees * Math.PI) / 180;

const scatter = (seed: number) => {
  const wave = Math.sin(seed * 91.7) * 9871.3;

  return wave - Math.floor(wave);
};

export const bridgesAlong = ({ length }: Seam) => {
  const count = Math.max(1, Math.round(length / HOLE_PITCH));

  return Array.from({ length: count }, (_, index) => (index * length) / count);
};

export const isSnapped = (seam: Seam, along: number, hinge: number, widest: number) =>
  Math.sin(toRadians(widest)) * Math.abs(along - hinge * seam.length) > SNAP_GAP;

const place = ({ stacked }: Seam, along: number, across: number) =>
  stacked ? `${along.toFixed(2)} ${across.toFixed(2)}` : `${across.toFixed(2)} ${along.toFixed(2)}`;

const swing = (along: number, pivot: number, turn: number) => ({
  across: Math.abs(along - pivot) * Math.sin(turn),
  along: pivot + (along - pivot) * Math.cos(turn),
});

interface Opening {
  /** Which end of the perforation holds: 0 is the start, 1 the end. */
  hinge: number;
  /** Widest angle this pull has reached, in degrees. */
  widest: number;
  /** Current angle in degrees, always positive. */
  angle: number;
}

/** Paper still holding across the gap, drawn as strips that thin as they stretch. */
export const bridgePath = (seam: Seam, { angle, hinge, widest }: Opening) => {
  if (angle < 0.05) {
    return "";
  }

  const pivot = hinge * seam.length;
  const turn = toRadians(angle);

  return bridgesAlong(seam)
    .filter((along) => along > 0 && !isSnapped(seam, along, hinge, widest))
    .map((along) => {
      const near = along - BRIDGE_HALF;
      const far = along + BRIDGE_HALF;

      const nearEnd = swing(near, pivot, turn);
      const farEnd = swing(far, pivot, turn);
      const thin = Math.min(BRIDGE_HALF * 0.8, nearEnd.across * 0.32);

      return [
        `M${place(seam, near, -0.6)}`,
        `Q${place(seam, near + thin, nearEnd.across / 2)} ${place(seam, nearEnd.along, nearEnd.across + 0.6)}`,
        `L${place(seam, farEnd.along, farEnd.across + 0.6)}`,
        `Q${place(seam, far - thin, farEnd.across / 2)} ${place(seam, far, -0.6)}Z`,
      ].join("");
    })
    .join("");
};

/** Ragged fibres left on one edge once a bridge gives. `side` is 1 for the art, -1 for the stub. */
export const tuftPath = (seam: Seam, { hinge, widest }: Opening, side: 1 | -1) =>
  bridgesAlong(seam)
    .filter((along) => along > 0 && isSnapped(seam, along, hinge, widest))
    .map((along) => {
      const share = scatter(along + 1);
      const reach = 0.8 + 2.6 * (side === 1 ? share : 1 - share);
      const lean = (scatter(along + 7) - 0.5) * BRIDGE_HALF;

      return [
        `M${place(seam, along - BRIDGE_HALF, -0.4 * side)}`,
        `L${place(seam, along + lean - 0.9, reach * side)}`,
        `L${place(seam, along + lean + 0.2, reach * 0.45 * side)}`,
        `L${place(seam, along + lean + 1.1, reach * 0.85 * side)}`,
        `L${place(seam, along + BRIDGE_HALF, -0.4 * side)}Z`,
      ].join("");
    })
    .join("");
