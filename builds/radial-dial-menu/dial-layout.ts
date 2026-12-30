import type { DialSection } from "./dial-sections";

export const DISH_EM = 42;
export const PANEL_WIDTH = 300;
export const ROW_GAP = 12;
export const ROW_HEIGHT = 56;
export const STACK_GUTTER = 30;

const SIDE_GAP = 76;
const SIDE_MIN = 700;
const STACK_GAP = 28;

export const naturalWidth = (size: number) => size + SIDE_GAP + PANEL_WIDTH;

const columnHeight = (rows: number) => rows * (ROW_HEIGHT + ROW_GAP) - ROW_GAP;

/** Beside the dish when there is room for both, under it when there is not. */
export const layoutDial = (size: number, width: number, sections: readonly DialSection[]) => {
  const rows = Math.max(1, ...sections.map((section) => section.entries.length));

  if (width < SIDE_MIN) {
    const dial = Math.min(size, width);
    const height = dial + STACK_GAP + columnHeight(rows);

    return {
      dial,
      dialTop: (height - dial) / 2,
      height,
      openX: 0,
      openY: (dial - height) / 2,
      panelTop: dial + STACK_GAP,
      stacked: true,
      width,
    };
  }

  const dial = Math.min(size, width - SIDE_GAP - PANEL_WIDTH);

  return {
    dial,
    dialTop: 0,
    height: dial,
    openX: (dial - width) / 2,
    openY: 0,
    panelTop: 0,
    stacked: false,
    width,
  };
};

export type DialLayout = ReturnType<typeof layoutDial>;

/** Centre of a section's row, measured from the top of the component. */
export const rowCenter = (layout: DialLayout, rows: number, index: number) => {
  const top = layout.stacked ? layout.panelTop : (layout.height - columnHeight(rows)) / 2;

  return top + index * (ROW_HEIGHT + ROW_GAP) + ROW_HEIGHT / 2;
};
