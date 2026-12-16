interface SplitterBounds {
  readonly min: number;
  readonly max: number;
}

/**
 * How a splitter maps pointer travel and keys onto the size it controls. `axis` is the pointer
 * axis it drags along; `sign` is +1 when moving along that axis grows the size; `scale` is 2 for a
 * centred box, which grows on both sides at once.
 */
export interface SplitterGeometry extends SplitterBounds {
  readonly axis: "x" | "y";
  readonly sign: 1 | -1;
  readonly scale?: number;
  readonly keys: { readonly grow: string; readonly shrink: string; readonly step: number };
}

const clampSize = ({ min, max }: SplitterBounds, size: number) =>
  Math.round(Math.min(max, Math.max(min, size)));

/**
 * Where a drag lands: the clamped size, or `collapse` once it is dragged past half the minimum
 * of a splitter that can collapse.
 */
export const dragSize = (
  geometry: SplitterGeometry,
  from: number,
  travel: number,
  collapsible: boolean,
) => {
  const raw = from + geometry.sign * (geometry.scale ?? 1) * travel;

  if (collapsible && raw < geometry.min / 2) {
    return { type: "collapse" } as const;
  }

  return { size: clampSize(geometry, raw), type: "resize" } as const;
};

/** The size a key moves to, or `null` for a key the splitter doesn't handle. */
export const keySize = (geometry: SplitterGeometry, size: number, key: string) => {
  const { grow, shrink, step } = geometry.keys;
  const scaled = step * (geometry.scale ?? 1);

  if (key === grow) {
    return clampSize(geometry, size + scaled);
  }

  if (key === shrink) {
    return clampSize(geometry, size - scaled);
  }

  return null;
};
