/** The search panel: closed, or open as a drawer (phones) or a dialog. */
export type SearchState =
  | { readonly status: "closed"; readonly drawer: boolean }
  | { readonly status: "open"; readonly drawer: boolean };

export type SearchAction =
  | { readonly type: "open"; readonly drawer: boolean }
  | { readonly type: "close" }
  | { readonly type: "toggle"; readonly drawer: boolean };

export const closedSearch = { drawer: false, status: "closed" } satisfies SearchState;

/** Whether it opens as a drawer is fixed until it closes, so crossing the breakpoint never remounts it, and closing keeps it so the exit plays in the same container. */
export const reduceSearch = (state: SearchState, action: SearchAction) => {
  switch (action.type) {
    case "open": {
      return { drawer: action.drawer, status: "open" } satisfies SearchState;
    }

    case "close": {
      return { drawer: state.drawer, status: "closed" } satisfies SearchState;
    }

    case "toggle": {
      return state.status === "open"
        ? ({ drawer: state.drawer, status: "closed" } satisfies SearchState)
        : ({ drawer: action.drawer, status: "open" } satisfies SearchState);
    }

    default: {
      return state;
    }
  }
};
