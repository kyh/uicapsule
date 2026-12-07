/**
 * Which demo the showcase is on. It plays through them in order until the viewer picks one, then
 * stays on that one. `run` changes whenever a demo starts over, `lap` each time one ends.
 */
export interface ShowcaseState {
  active: number;
  lap: number;
  pinned: boolean;
  run: number;
}

export type ShowcaseAction =
  | { type: "finished"; count: number }
  | { type: "picked"; index: number };

export const initialShowcase: ShowcaseState = { active: 0, lap: 0, pinned: false, run: 0 };

export const showcaseReducer = (state: ShowcaseState, action: ShowcaseAction) => {
  if (action.type === "picked") {
    return {
      active: action.index,
      lap: state.lap + 1,
      pinned: true,
      run: state.run + 1,
    } satisfies ShowcaseState;
  }

  if (state.pinned || action.count < 2) {
    return { ...state, lap: state.lap + 1 } satisfies ShowcaseState;
  }

  return {
    active: (state.active + 1) % action.count,
    lap: state.lap + 1,
    pinned: false,
    run: state.run + 1,
  } satisfies ShowcaseState;
};
