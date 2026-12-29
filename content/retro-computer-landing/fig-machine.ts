export interface FigFile {
  name: string;
  text: string;
}

export type FigApp = "disk" | "memo" | "system" | "think" | "trash";

export interface FigWindow {
  app: FigApp;
  x: number;
  y: number;
}

export interface FigDraft extends FigFile {
  by: "tour" | "user";
}

export interface FigState {
  disk: boolean;
  draft: { by: FigDraft["by"]; rest: string } | null;
  filed: number;
  memo: FigFile;
  disposable: boolean;
  thought: number;
  tour: number;
  trash: FigFile[];
  typed: boolean;
  windows: FigWindow[];
}

type FigStep =
  | { type: "advance" }
  | { type: "close"; app: FigApp }
  | { type: "disk"; inserted: boolean }
  | { type: "draft"; draft: FigDraft }
  | { type: "edit"; text: string }
  | { type: "empty-trash" }
  | { type: "finish-draft" }
  | { type: "move"; app: FigApp; x: number; y: number }
  | { type: "new-memo" }
  | { type: "open"; app: FigApp }
  | { type: "open-file"; file: FigFile }
  | { type: "restore"; file: FigFile }
  | { type: "resume-tour" }
  | { type: "think" }
  | { type: "yield-tour" };

export type FigAction = FigStep | { type: "tour"; step: FigTourStep; total: number };

export interface FigTourStep {
  actions: FigStep[];
  wait: number;
}

export const UNTITLED = "Untitled.txt";

const TRASH_LIMIT = 4;

export const SCREEN = { height: 172, width: 228 };

const HOME: Record<FigApp, { x: number; y: number }> = {
  disk: { x: 88, y: 70 },
  memo: { x: 73, y: 22 },
  system: { x: 78, y: 58 },
  think: { x: 75, y: 86 },
  trash: { x: 84, y: 78 },
};

export const APP_SIZE: Record<FigApp, { height: number; width: number }> = {
  disk: { height: 92, width: 132 },
  memo: { height: 94, width: 151 },
  system: { height: 100, width: 142 },
  think: { height: 74, width: 146 },
  trash: { height: 82, width: 128 },
};

export const initialFigState = (memo: string) => ({
  disk: false,
  draft: memo ? { by: "tour" as const, rest: memo } : null,
  filed: 0,
  memo: { name: UNTITLED, text: "" },
  disposable: true,
  thought: 0,
  tour: 0,
  trash: [],
  typed: false,
  windows: [{ app: "memo" as const, ...HOME.memo }],
});

const raise = (windows: FigWindow[], app: FigApp) => {
  const existing = windows.find((item) => item.app === app);

  return [...windows.filter((item) => item.app !== app), existing ?? { app, ...HOME[app] }];
};

const fileMemo = (state: FigState) => {
  if (!state.typed || state.memo.text.trim() === "") {
    return state;
  }

  const filed = state.filed + 1;
  const file = { name: `Memo ${filed}.txt`, text: state.memo.text };

  return { ...state, filed, trash: [file, ...state.trash].slice(0, TRASH_LIMIT) };
};

const showFile = (state: FigState, file: FigFile) => ({
  ...fileMemo(state),
  draft: null,
  memo: file,
  disposable: false,
  typed: false,
  windows: raise(state.windows, "memo"),
});

const append = (state: FigState, length: number) => {
  if (!state.draft) {
    return state;
  }

  const { by, rest } = state.draft;
  const left = rest.slice(length);

  return {
    ...state,
    draft: left === "" ? null : { by, rest: left },
    memo: { ...state.memo, text: state.memo.text + rest.slice(0, length) },
  };
};

const startDraft = (state: FigState, { by, name, text }: FigDraft) => ({
  ...showFile(state, { name, text: "" }),
  draft: { by, rest: text },
  disposable: by === "tour",
});

const restore = (state: FigState, file: FigFile) => ({
  ...showFile({ ...state, trash: state.trash.filter((item) => item !== file) }, file),
  typed: true,
});

const moveWindow = (state: FigState, app: FigApp, left: number, top: number) => {
  const { height, width } = APP_SIZE[app];
  const x = Math.min(SCREEN.width - width, Math.max(0, left));
  const y = Math.min(SCREEN.height - height, Math.max(14, top));

  return {
    ...state,
    windows: state.windows.map((item) => (item.app === app ? { ...item, x, y } : item)),
  };
};

const setDisk = (state: FigState, inserted: boolean) => ({
  ...state,
  disk: inserted,
  windows: inserted ? raise(state.windows, "disk") : state.windows,
});

const resumeTour = (state: FigState) => ({
  ...showFile(state, { name: UNTITLED, text: "" }),
  tour: 0,
  windows: [{ app: "memo" as const, ...HOME.memo }],
});

const reduceStep = (state: FigState, action: FigStep) => {
  switch (action.type) {
    case "advance": {
      return append(state, 1);
    }

    case "close": {
      return { ...state, windows: state.windows.filter((item) => item.app !== action.app) };
    }

    case "disk": {
      return setDisk(state, action.inserted);
    }

    case "draft": {
      return startDraft(state, action.draft);
    }

    case "edit": {
      return {
        ...state,
        draft: null,
        memo: { ...state.memo, text: action.text },
        disposable: false,
        typed: true,
      };
    }

    case "empty-trash": {
      return { ...state, trash: [] };
    }

    case "finish-draft": {
      return append(state, Infinity);
    }

    case "move": {
      return moveWindow(state, action.app, action.x, action.y);
    }

    case "new-memo": {
      return showFile(state, { name: UNTITLED, text: "" });
    }

    case "open": {
      return { ...state, windows: raise(state.windows, action.app) };
    }

    case "open-file": {
      return showFile(state, action.file);
    }

    case "restore": {
      return restore(state, action.file);
    }

    case "resume-tour": {
      return resumeTour(state);
    }

    case "think": {
      return { ...state, thought: state.thought + 1, windows: raise(state.windows, "think") };
    }

    case "yield-tour": {
      return state.draft?.by === "tour" ? { ...state, draft: null, disposable: true } : state;
    }

    default: {
      return state;
    }
  }
};

const runTour = (state: FigState, { actions }: FigTourStep, total: number) => {
  let next = state;

  for (const action of actions) {
    next = reduceStep(next, action);
  }

  return { ...next, tour: (state.tour + 1) % total };
};

export const figReducer = (state: FigState, action: FigAction) =>
  action.type === "tour" ? runTour(state, action.step, action.total) : reduceStep(state, action);

export const buildTour = (memo: string, files: FigFile[]) => {
  const [first] = files;

  const steps: FigTourStep[] = [
    { actions: [{ inserted: true, type: "disk" }], wait: 2200 },
    {
      actions: first ? [{ file: first, type: "open-file" }] : [{ app: "system", type: "open" }],
      wait: 3000,
    },
    { actions: [{ type: "think" }], wait: 3200 },
    {
      actions: [
        { app: "disk", type: "close" },
        { app: "think", type: "close" },
        { app: "system", type: "close" },
        { inserted: false, type: "disk" },
      ],
      wait: 4200,
    },
    {
      actions: [{ draft: { by: "tour", name: UNTITLED, text: memo }, type: "draft" }],
      wait: 1800,
    },
  ];

  return steps;
};
