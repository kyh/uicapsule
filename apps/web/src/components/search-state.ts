/** Which list the search dialog shows before anything is typed. */
export type SearchView = "trending" | "element" | "style";

/** The search dialog: closed, or open with what is typed and the list being browsed. */
export type SearchState =
  | { readonly status: "closed" }
  | { readonly status: "open"; readonly query: string; readonly view: SearchView };

export type SearchAction =
  | { readonly type: "open" }
  | { readonly type: "close" }
  | { readonly type: "toggle" }
  | { readonly type: "type"; readonly query: string }
  | { readonly type: "browse"; readonly view: SearchView };

export const closedSearch = { status: "closed" } satisfies SearchState;

const openSearch = { query: "", status: "open", view: "trending" } satisfies SearchState;

/** Opening always starts fresh, on Trending with nothing typed; typing and browsing need it open. */
export const reduceSearch = (state: SearchState, action: SearchAction) => {
  switch (action.type) {
    case "open": {
      return openSearch;
    }

    case "close": {
      return closedSearch;
    }

    case "toggle": {
      return state.status === "open" ? closedSearch : openSearch;
    }

    case "type": {
      return state.status === "open" ? { ...state, query: action.query } : state;
    }

    case "browse": {
      return state.status === "open" ? { ...state, view: action.view } : state;
    }

    default: {
      return state;
    }
  }
};
