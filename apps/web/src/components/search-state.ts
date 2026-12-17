/** Which list the search dialog shows before anything is typed. */
type SearchView = "trending" | "element" | "style";

/** The search dialog: closed, or open with what is typed and the list being browsed. */
export type SearchState =
  | { readonly status: "closed"; readonly drawer: boolean }
  | {
      readonly status: "open";
      readonly query: string;
      readonly view: SearchView;
      readonly filters: boolean;
      readonly drawer: boolean;
    };

export type SearchAction =
  | { readonly type: "open"; readonly drawer: boolean }
  | { readonly type: "filter"; readonly drawer: boolean }
  | { readonly type: "close" }
  | { readonly type: "toggle"; readonly drawer: boolean }
  | { readonly type: "type"; readonly query: string }
  | { readonly type: "browse"; readonly view: SearchView };

export const closedSearch = { drawer: false, status: "closed" } satisfies SearchState;

const closeSearch = (state: SearchState) =>
  ({ drawer: state.drawer, status: "closed" }) satisfies SearchState;

const openSearch = (drawer: boolean, filters = false) =>
  ({ drawer, filters, query: "", status: "open", view: "trending" }) satisfies SearchState;

/** Opening always starts fresh, on Trending with nothing typed; `filter` opens it on the filters. Whether it opens as a drawer is fixed until it closes, so crossing the breakpoint never remounts it. Typing and browsing need it open. */
export const reduceSearch = (state: SearchState, action: SearchAction) => {
  switch (action.type) {
    case "open": {
      return openSearch(action.drawer);
    }

    case "filter": {
      return openSearch(action.drawer, true);
    }

    case "close": {
      return closeSearch(state);
    }

    case "toggle": {
      return state.status === "open" ? closeSearch(state) : openSearch(action.drawer);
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
