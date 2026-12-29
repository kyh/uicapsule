import type { LanyardLayout, Point } from "./lanyard";

/** The pass is drawn at 480 by 850 and scaled to its stage. */
export const PASS = { height: 850, hang: 30, width: 480 };

const READER = { height: 196, width: 136 };
const GAP = 88;

export interface StageLayout {
  lanyard: LanyardLayout;
  /** Pixels per drawn unit. */
  unit: number;
  reader: Point & { height: number; width: number };
}

/** Beside the pass when there is room, under it when there is not. */
export const layOutStage = (width: number, height: number, size: number) => {
  const isWide = width > height * 0.95;
  const room = isWide ? (width * 0.4) / PASS.width : (width * 0.7) / PASS.width;
  const unit = size * Math.min((height * (isWide ? 0.765 : 0.6)) / PASS.height, room);
  const passHeight = PASS.height * unit;
  const spare = Math.max(height * 0.1, height - passHeight);
  const top = isWide ? spare * 0.7 : spare * 0.42;
  const aside = (PASS.width / 2 + GAP + READER.width / 2) * unit;
  const centerX = width / 2 - (isWide ? aside * 0.22 : 0);
  const rest = { x: centerX, y: top - PASS.hang * unit };
  const spread = 84 * unit;

  return {
    lanyard: {
      anchors: [
        { x: centerX - spread, y: -48 },
        { x: centerX + spread, y: -48 },
      ],
      drop: (PASS.height + PASS.hang) * unit,
      reach: passHeight * 0.34,
      rest,
      width: PASS.width * unit,
    },
    reader: {
      height: READER.height * unit,
      width: READER.width * unit,
      x: isWide ? centerX + aside : centerX,
      y: isWide
        ? top + passHeight * 0.5
        : Math.min(height - READER.height * unit * 0.6, top + passHeight + READER.height * unit),
    },
    unit,
  } satisfies StageLayout;
};
