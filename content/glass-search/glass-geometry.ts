export interface GlassGeometry {
  /** Horizontal centre both bodies share. */
  center: number;
  /** Top of the pill. */
  top: number;
  pillWidth: number;
  pillHeight: number;
  dropTop: number;
  dropWidth: number;
  dropHeight: number;
  /** Corner radius the drop relaxes to once it is large enough. */
  dropRadius: number;
  /** Gap at which the neck between the bodies snaps. */
  pinch: number;
}

export const cornerOf = ({ dropHeight, dropRadius, dropWidth }: GlassGeometry) =>
  Math.max(Math.min(dropRadius, dropWidth / 2, dropHeight / 2), 0);

const px = (value: number) => value.toFixed(2);

const arcInset = (radius: number, distance: number) =>
  Math.sqrt(Math.max(radius ** 2 - Math.min(Math.abs(distance), radius) ** 2, 0));

const pillPath = ({ center, pillHeight, pillWidth, top }: GlassGeometry, joint: string) => {
  const radius = pillHeight / 2;
  const flat = Math.max(pillWidth / 2 - radius, 0);
  const bottom = top + pillHeight;

  return [
    `M${px(center - flat)} ${px(top)}`,
    `H${px(center + flat)}`,
    `A${px(radius)} ${px(radius)} 0 0 1 ${px(center + flat)} ${px(bottom)}`,
    joint,
    `H${px(center - flat)}`,
    `A${px(radius)} ${px(radius)} 0 0 1 ${px(center - flat)} ${px(top)}`,
    "Z",
  ].join("");
};

const dropPath = (geometry: GlassGeometry) => {
  const { center, dropHeight, dropTop, dropWidth } = geometry;
  const corner = cornerOf(geometry);
  const half = dropWidth / 2;
  const arc = `A${px(corner)} ${px(corner)} 0 0 1`;

  return [
    `M${px(center - half + corner)} ${px(dropTop)}`,
    `H${px(center + half - corner)}`,
    `${arc} ${px(center + half)} ${px(dropTop + corner)}`,
    `V${px(dropTop + dropHeight - corner)}`,
    `${arc} ${px(center + half - corner)} ${px(dropTop + dropHeight)}`,
    `H${px(center - half + corner)}`,
    `${arc} ${px(center - half)} ${px(dropTop + dropHeight - corner)}`,
    `V${px(dropTop + corner)}`,
    `${arc} ${px(center - half + corner)} ${px(dropTop)}`,
    "Z",
  ].join("");
};

const dropHalfAt = (geometry: GlassGeometry, y: number) => {
  const { dropHeight, dropTop, dropWidth } = geometry;
  const corner = cornerOf(geometry);
  const upper = Math.max(dropTop + corner - y, 0);
  const lower = Math.max(y - (dropTop + dropHeight - corner), 0);

  return dropWidth / 2 - corner + arcInset(corner, Math.max(upper, lower));
};

const lowerDrop = (geometry: GlassGeometry, y: number, half: number) => {
  const { center, dropHeight, dropTop, dropWidth } = geometry;
  const corner = cornerOf(geometry);
  const arc = `A${px(corner)} ${px(corner)} 0 0 1`;
  const wide = dropWidth / 2;
  const base = dropTop + dropHeight;
  const shoulder = Math.max(dropTop + corner, y);
  const waist = Math.max(base - corner, y);
  const upper = y < dropTop + corner;

  return [
    upper ? `${arc} ${px(center + wide)} ${px(shoulder)}` : "",
    waist > shoulder ? `V${px(waist)}` : "",
    `${arc} ${px(center + wide - corner)} ${px(base)}`,
    `H${px(center - wide + corner)}`,
    `${arc} ${px(center - (y > base - corner ? half : wide))} ${px(waist)}`,
    waist > shoulder ? `V${px(shoulder)}` : "",
    upper ? `${arc} ${px(center - half)} ${px(y)}` : "",
  ].join("");
};

const neckOf = (geometry: GlassGeometry, gap: number) => {
  const rest = Math.max(geometry.dropWidth / 2 - cornerOf(geometry), geometry.dropRadius * 0.42);

  return rest * (1 - Math.min(Math.max(gap, 0) / geometry.pinch, 1) ** 2);
};

/** Outline of the pill and the drop under it, one liquid body until the neck between them snaps. */
export const glassPath = (geometry: GlassGeometry) => {
  const { center, dropHeight, dropTop, dropRadius, pillHeight, pillWidth, top } = geometry;
  const bottom = top + pillHeight;
  const gap = dropTop - bottom;
  const flat = Math.max(pillWidth / 2 - pillHeight / 2, 0);
  const below = dropTop + dropHeight - bottom;

  if (dropHeight < 1 || below <= 0.5) {
    return pillPath(geometry, "");
  }

  const neck = neckOf(geometry, gap);

  if (gap >= geometry.pinch || neck < 0.6) {
    return pillPath(geometry, "") + dropPath(geometry);
  }

  const crossing = gap < 0 ? dropHalfAt(geometry, bottom) : 0;
  const waist = Math.min(Math.max(neck, crossing), flat);
  const fillet = Math.min(dropRadius * 0.55, below * 0.45, 3 + waist * 0.6);
  const joint = Math.min(waist + fillet, Math.max(flat, waist));
  const middle = bottom + Math.max(gap, 0) / 2;
  const landing = Math.max(bottom, dropTop) + fillet * (gap < 0 ? 1 : 0.5);
  const reach = Math.max(dropHalfAt(geometry, landing), 0);

  const down = `C${px(center + waist)} ${px(bottom)} ${px(center + waist)} ${px(middle)} ${px(center + reach)} ${px(landing)}`;
  const up = `C${px(center - waist)} ${px(middle)} ${px(center - waist)} ${px(bottom)} ${px(center - joint)} ${px(bottom)}`;

  return pillPath(
    geometry,
    `H${px(center + joint)}${down}${lowerDrop(geometry, landing, reach)}${up}`,
  );
};
