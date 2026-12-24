export type PanelId = "info" | "props" | "code";

interface PanelBounds {
  readonly min: number;
  readonly max: number;
  readonly initial: number;
  readonly dimension: "width" | "height";
  /** The space the panel takes in the workspace: its size, or `0px` while it is closed. */
  readonly cssVar: `--${string}`;
  /** The size the panel opens at, whether it is open or not. */
  readonly sizeVar: `--${string}`;
}

export const PANEL_BOUNDS = {
  code: {
    cssVar: "--code-h",
    dimension: "height",
    initial: 280,
    max: 720,
    min: 140,
    sizeVar: "--code-size",
  },
  info: {
    cssVar: "--info-w",
    dimension: "width",
    initial: 340,
    max: 560,
    min: 280,
    sizeVar: "--info-size",
  },
  props: {
    cssVar: "--props-w",
    dimension: "width",
    initial: 300,
    max: 480,
    min: 240,
    sizeVar: "--props-size",
  },
} satisfies Record<PanelId, PanelBounds>;

export const PANEL_IDS = ["info", "props", "code"] as const satisfies readonly PanelId[];

export interface PanelState {
  readonly open: boolean;
  readonly size: number;
}

export type PanelLayout = Readonly<Record<PanelId, PanelState>>;

/**
 * `toggle` and `close` slide a panel; `resize` sets the size a drag or a key landed on. A drag
 * that collapses the panel closes it with the `size` it started from, so it reopens there.
 */
export type PanelAction =
  | { readonly type: "toggle"; readonly panel: PanelId }
  | { readonly type: "close"; readonly panel: PanelId; readonly size?: number }
  | { readonly type: "resize"; readonly panel: PanelId; readonly size: number };

export const DEFAULT_LAYOUT = {
  code: { open: false, size: PANEL_BOUNDS.code.initial },
  info: { open: true, size: PANEL_BOUNDS.info.initial },
  props: { open: true, size: PANEL_BOUNDS.props.initial },
} satisfies PanelLayout;

export const clampPanel = (id: PanelId, size: number) =>
  Math.round(Math.min(PANEL_BOUNDS[id].max, Math.max(PANEL_BOUNDS[id].min, size)));

const nextPanel = (panel: PanelState, action: PanelAction) => {
  switch (action.type) {
    case "toggle": {
      return { open: !panel.open, size: panel.size };
    }

    case "close": {
      return { open: false, size: clampPanel(action.panel, action.size ?? panel.size) };
    }

    case "resize": {
      return { open: panel.open, size: clampPanel(action.panel, action.size) };
    }

    default: {
      return action satisfies never;
    }
  }
};

/** The layout after an action, or the same object when the action changes nothing. */
export const reducePanels = (layout: PanelLayout, action: PanelAction) => {
  const panel = layout[action.panel];
  const next = nextPanel(panel, action);

  return next.open === panel.open && next.size === panel.size
    ? layout
    : ({ ...layout, [action.panel]: next } satisfies PanelLayout);
};

/** Whether going from one layout to the next opens or closes a panel, which slides; a resize never does. */
export const panelsSlide = (from: PanelLayout, to: PanelLayout) =>
  PANEL_IDS.some((id) => from[id].open !== to[id].open);
