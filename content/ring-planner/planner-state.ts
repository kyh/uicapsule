export interface PlannerEvent {
  id: string;
  title: string;
  /** Minutes after midnight. */
  start: number;
  end: number;
  /** Draws the entry as a plain rule instead of a tinted block. */
  quiet?: boolean;
}

export interface PlannerTask {
  id: string;
  text: string;
  done?: boolean;
  tag?: string;
  due?: string;
}

export interface PlannerEntry {
  label?: string;
  events?: PlannerEvent[];
  tasks?: PlannerTask[];
  notes?: string;
}

/** Entries by page: `YYYY-MM-DD` for a day, `YYYY-MM` for a month opener. */
export type PlannerBook = Record<string, PlannerEntry>;

export interface PlannerState {
  book: PlannerBook;
  editing: string;
  refocus: string;
  serial: number;
}

export type PlannerAction =
  | { type: "edit"; id: string }
  | { type: "close"; refocus: string }
  | { type: "add-event"; page: string; start: number }
  | { type: "move-event"; page: string; id: string; start: number; end: number }
  | { type: "rename-event"; page: string; id: string; title: string }
  | { type: "remove-event"; page: string; id: string }
  | { type: "add-task"; page: string }
  | { type: "toggle-task"; page: string; id: string; done: boolean }
  | { type: "rename-task"; page: string; id: string; text: string }
  | { type: "remove-task"; page: string; id: string }
  | { type: "write"; page: string; notes: string };

export const DAY_START = 8 * 60;
export const DAY_END = 18 * 60;
export const SNAP = 10;

const withEntry = (
  state: PlannerState,
  page: string,
  update: (entry: PlannerEntry) => PlannerEntry,
) => ({
  ...state,
  book: { ...state.book, [page]: update(state.book[page] ?? {}) },
});

const updateEvent = (state: PlannerState, page: string, id: string, patch: Partial<PlannerEvent>) =>
  withEntry(state, page, (entry) => ({
    ...entry,
    events: entry.events?.map((event) => (event.id === id ? { ...event, ...patch } : event)),
  }));

const updateTask = (state: PlannerState, page: string, id: string, patch: Partial<PlannerTask>) =>
  withEntry(state, page, (entry) => ({
    ...entry,
    tasks: entry.tasks?.map((task) => (task.id === id ? { ...task, ...patch } : task)),
  }));

const addEvent = (state: PlannerState, page: string, from: number) => {
  const id = `written-${state.serial}`;
  const start = Math.min(from, DAY_END - 60);

  return {
    ...withEntry(state, page, (entry) => ({
      ...entry,
      events: [...(entry.events ?? []), { end: start + 60, id, start, title: "" }],
    })),
    editing: id,
    serial: state.serial + 1,
  };
};

const addTask = (state: PlannerState, page: string) => {
  const id = `written-${state.serial}`;

  return {
    ...withEntry(state, page, (entry) => ({
      ...entry,
      tasks: [...(entry.tasks ?? []), { id, text: "" }],
    })),
    editing: id,
    serial: state.serial + 1,
  };
};

export const plannerReducer = (state: PlannerState, action: PlannerAction) => {
  switch (action.type) {
    case "edit": {
      return { ...state, editing: action.id, refocus: "" };
    }

    case "close": {
      return { ...state, editing: "", refocus: action.refocus };
    }

    case "add-event": {
      return addEvent(state, action.page, action.start);
    }

    case "move-event": {
      return updateEvent(state, action.page, action.id, { end: action.end, start: action.start });
    }

    case "rename-event": {
      return updateEvent(state, action.page, action.id, { title: action.title });
    }

    case "remove-event": {
      return withEntry(state, action.page, (entry) => ({
        ...entry,
        events: entry.events?.filter((event) => event.id !== action.id),
      }));
    }

    case "add-task": {
      return addTask(state, action.page);
    }

    case "toggle-task": {
      return updateTask(state, action.page, action.id, { done: action.done });
    }

    case "rename-task": {
      return updateTask(state, action.page, action.id, { text: action.text });
    }

    case "remove-task": {
      return withEntry(state, action.page, (entry) => ({
        ...entry,
        tasks: entry.tasks?.filter((task) => task.id !== action.id),
      }));
    }

    case "write": {
      return withEntry(state, action.page, (entry) => ({ ...entry, notes: action.notes }));
    }

    default: {
      return state;
    }
  }
};
