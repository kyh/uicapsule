export type BlockKind =
  | "bar"
  | "bars"
  | "button"
  | "chart"
  | "headline"
  | "image"
  | "nav"
  | "text"
  | "tile";

export interface WireframeBlock {
  /** Blocks that share an id across versions morph into each other. */
  id: string;
  kind: BlockKind;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Wireframe {
  file: string;
  blocks: WireframeBlock[];
  /** Offset drop shadow under the card. */
  hardShadow: boolean;
  /** Corner radius of every block. */
  radius: number;
  /** Outline width of every block. */
  stroke: number;
  /** Paper colour, 0 is dark and 1 is light. */
  tone: number;
}

export const WIREFRAME_WIDTH = 480;
export const WIREFRAME_HEIGHT = 168;

const block = (
  id: string,
  kind: BlockKind,
  [x, y, w, h]: readonly [number, number, number, number],
) => ({ h, id, kind, w, x, y }) satisfies WireframeBlock;

const SOFT = { hardShadow: false, radius: 7, stroke: 1, tone: 0 };
const STARK = { hardShadow: true, radius: 0, stroke: 2, tone: 0 };

export const DASHBOARD: Wireframe = {
  ...SOFT,
  blocks: [
    block("nav", "nav", [10, 10, 112, 148]),
    block("head", "bar", [130, 10, 340, 26]),
    block("main", "tile", [130, 44, 166, 114]),
    block("side", "tile", [304, 44, 166, 114]),
  ],
  file: "dashboard.tsx",
};

export const BLOG: Wireframe = {
  ...SOFT,
  blocks: [
    block("head", "bar", [10, 10, 460, 22]),
    block("main", "image", [10, 40, 288, 70]),
    block("a", "headline", [10, 118, 288, 40]),
    block("side", "text", [306, 40, 164, 118]),
  ],
  file: "blog.tsx",
};

export const NOTES: Wireframe = {
  ...SOFT,
  blocks: [
    block("nav", "nav", [10, 10, 74, 148]),
    block("a", "text", [92, 10, 118, 44]),
    block("b", "text", [92, 62, 118, 44]),
    block("c", "text", [92, 114, 118, 44]),
    block("main", "headline", [218, 10, 252, 148]),
  ],
  file: "notes.tsx",
};

export const LANDING: Wireframe = {
  ...STARK,
  blocks: [
    block("head", "bar", [10, 10, 460, 24]),
    block("main", "headline", [10, 42, 270, 78]),
    block("side", "image", [288, 42, 182, 116]),
    block("cta", "button", [10, 128, 104, 30]),
    block("a", "text", [122, 128, 158, 30]),
  ],
  file: "landing.tsx",
};

export const BOARD: Wireframe = {
  ...SOFT,
  blocks: [
    block("head", "bar", [10, 10, 460, 22]),
    block("nav", "nav", [10, 40, 109, 118]),
    block("a", "text", [127, 40, 109, 70]),
    block("b", "text", [127, 118, 109, 40]),
    block("main", "tile", [244, 40, 109, 118]),
    block("c", "text", [361, 40, 109, 34]),
    block("side", "image", [361, 82, 109, 76]),
  ],
  file: "board.tsx",
};

export const GALLERY: Wireframe = {
  ...SOFT,
  blocks: [
    block("main", "image", [10, 10, 196, 148]),
    block("a", "image", [214, 10, 124, 70]),
    block("b", "image", [346, 10, 124, 70]),
    block("side", "image", [214, 88, 256, 70]),
  ],
  file: "gallery.tsx",
};

const CHART_KINDS = new Map<BlockKind, BlockKind>([
  ["headline", "chart"],
  ["image", "chart"],
  ["text", "bars"],
]);

export const withCharts = (wireframe: Wireframe) => {
  const open = wireframe.blocks.filter(({ kind }) => kind === "tile");

  const kinds = new Map<string, BlockKind>(
    open.map(({ id }, index) => [id, index % 2 === 0 ? "chart" : "bars"]),
  );

  return {
    ...wireframe,
    blocks: wireframe.blocks.map((item) => ({
      ...item,
      kind:
        kinds.get(item.id) ??
        (open.length > 0 ? item.kind : CHART_KINDS.get(item.kind)) ??
        item.kind,
    })),
  } satisfies Wireframe;
};

export const mirrored = (wireframe: Wireframe) =>
  ({
    ...wireframe,
    blocks: wireframe.blocks.map((item) => ({ ...item, x: WIREFRAME_WIDTH - item.x - item.w })),
  }) satisfies Wireframe;
