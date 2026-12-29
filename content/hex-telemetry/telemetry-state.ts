import type { Trainer } from "./trainer";

export type HoldSource = "curve" | "keys" | "row" | "tour";

export interface TelemetryState {
  /** Held step, or null while the readout follows the run. */
  cursor: number | null;
  /** Step at the right edge of the curves once the view settles. */
  head: number;
  /** Step on the register's last row once the view settles. */
  list: number;
  live: number;
  oldest: number;
  /** Where the curves are while they glide toward `head`. */
  shownHead: number;
  /** Where the register is while it glides toward `list`. */
  shownList: number;
  source: HoldSource | null;
  /** Top of the loss axis. */
  top: number;
  trainer: Trainer;
}

interface View {
  rows: number;
  window: number;
}

export type TelemetryAction =
  | { type: "drop" }
  | { cursor: number; source: HoldSource; type: "hold"; view: View }
  | {
      dt: number;
      glide: boolean;
      live: number;
      oldest: number;
      peak: number;
      type: "frame";
    };

const GLIDE_RATE = 34;
const CATCH_UP_SPEED = 170;
const AXIS_RATE = 7;
const SETTLED = 0.004;

export const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

const approach = (from: number, to: number, dt: number) => {
  const gap = to - from;

  if (Math.abs(gap) < SETTLED) {
    return to;
  }

  const stride = Math.min(Math.abs(gap) * (1 - Math.exp(-dt * GLIDE_RATE)), CATCH_UP_SPEED * dt);

  return from + Math.sign(gap) * stride;
};

const listFor = (state: TelemetryState, cursor: number, source: HoldSource, rows: number) => {
  const first = Math.min(state.oldest + rows - 1, state.live);

  if (source === "curve") {
    return clamp(cursor + Math.floor(rows / 2), first, state.live);
  }

  return clamp(clamp(state.list, cursor, cursor + rows - 1), first, state.live);
};

export const createTelemetryState = (trainer: Trainer) => {
  const live = trainer.latest();

  const initial: TelemetryState = {
    cursor: null,
    head: live,
    list: live,
    live,
    oldest: trainer.oldest(),
    shownHead: live,
    shownList: live,
    source: null,
    top: 1,
    trainer,
  };

  return initial;
};

export const telemetryReducer = (state: TelemetryState, action: TelemetryAction) => {
  if (action.type === "drop") {
    return { ...state, cursor: null, head: state.live, list: state.live, source: null };
  }

  if (action.type === "hold") {
    const { rows, window } = action.view;
    const cursor = clamp(action.cursor, state.oldest, state.live);

    return {
      ...state,
      cursor,
      head: clamp(state.head, cursor, Math.max(cursor, cursor + window - 1)),
      list: listFor(state, cursor, action.source, rows),
      source: action.source,
    };
  }

  const following = state.cursor === null;
  const head = following ? action.live : state.head;
  const list = following ? action.live : state.list;

  return {
    ...state,
    head,
    list,
    live: action.live,
    oldest: action.oldest,
    shownHead: action.glide ? approach(state.shownHead, head, action.dt) : head,
    shownList: action.glide ? approach(state.shownList, list, action.dt) : list,
    top: action.glide
      ? state.top + (action.peak - state.top) * (1 - Math.exp(-action.dt * AXIS_RATE))
      : action.peak,
  };
};

export const isResting = (state: TelemetryState, live: number, peak: number) =>
  state.live === live &&
  state.shownHead === state.head &&
  state.shownList === state.list &&
  Math.abs(state.top - peak) < SETTLED;
