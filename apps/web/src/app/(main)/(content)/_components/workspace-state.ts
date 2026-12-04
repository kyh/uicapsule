/**
 * What the component workspace is showing: the active component, whether the inspector is on
 * for it, and the preview width chosen for each component this visit.
 */
export interface WorkspaceState {
  readonly slug: string;
  readonly inspect: boolean;
  readonly widths: Readonly<Record<string, number>>;
}

export type WorkspaceAction =
  | { readonly type: "select"; readonly slug: string }
  | { readonly type: "toggle-inspect" }
  | { readonly type: "end-inspect" }
  | { readonly type: "resize"; readonly width: number };

export const initialWorkspace = (slug: string) =>
  ({ inspect: false, slug, widths: {} }) satisfies WorkspaceState;

/**
 * Selecting another component, however it happens (a click, J/K, Back or a route change), ends
 * inspecting, since the inspector belongs to the frame being replaced. Widths are remembered per
 * component, so coming back finds the width it was left at.
 */
export const reduceWorkspace = (state: WorkspaceState, action: WorkspaceAction) => {
  switch (action.type) {
    case "select": {
      return action.slug === state.slug ? state : { ...state, inspect: false, slug: action.slug };
    }

    case "toggle-inspect": {
      return { ...state, inspect: !state.inspect };
    }

    case "end-inspect": {
      return state.inspect ? { ...state, inspect: false } : state;
    }

    case "resize": {
      return { ...state, widths: { ...state.widths, [state.slug]: action.width } };
    }

    default: {
      return state;
    }
  }
};
