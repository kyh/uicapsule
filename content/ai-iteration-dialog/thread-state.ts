import type { IterationResult } from "./draft-iteration";
import type { Wireframe } from "./wireframe";

export type IterationPhase = "building" | "done" | "failed" | "planning" | "stopped";

export interface Iteration {
  id: string;
  attachments: string[];
  /** Index of the version this one was built from. */
  base: number;
  phase: IterationPhase;
  prompt: string;
  sentAt: string;
  repliedAt: string;
  steps: string[];
  stepsDone: number;
  version: number | null;
  wireframe: Wireframe | null;
  words: string[];
  wordsShown: number;
}

export interface ThreadState {
  attachments: string[];
  draft: string;
  iterations: Iteration[];
  selected: number;
  versions: Wireframe[];
}

export interface OpeningIteration {
  prompt: string;
  reply: string;
  wireframe: Wireframe;
  sentAt?: string;
  repliedAt?: string;
}

export type ThreadAction =
  | { type: "attach"; names: string[] }
  | { type: "build"; result: IterationResult }
  | { type: "detach"; name: string }
  | { type: "edit"; draft: string }
  | { type: "fail"; message: string }
  | { type: "plan"; steps: string[] }
  | { type: "select"; version: number }
  | { type: "send"; attachments: string[]; prompt: string }
  | { type: "settle" }
  | { type: "step"; count: number }
  | { type: "stop" }
  | { type: "stream"; count: number };

const toWords = (reply: string) => reply.split(" ");

export const openThread = ({
  prompt,
  reply,
  wireframe,
  sentAt = "",
  repliedAt = "",
}: OpeningIteration) => {
  const words = toWords(reply);

  return {
    attachments: [],
    draft: "",
    iterations: [
      {
        attachments: [],
        base: 0,
        id: "opening",
        phase: "done",
        prompt,
        repliedAt,
        sentAt,
        steps: [],
        stepsDone: 0,
        version: 0,
        wireframe,
        words,
        wordsShown: words.length,
      },
    ],
    selected: 0,
    versions: [wireframe],
  } satisfies ThreadState;
};

const updateLast = (state: ThreadState, change: (last: Iteration) => Partial<Iteration>) => ({
  ...state,
  iterations: state.iterations.map((iteration, index) =>
    index === state.iterations.length - 1 ? { ...iteration, ...change(iteration) } : iteration,
  ),
});

export const isBusy = ({ iterations }: ThreadState) => {
  const phase = iterations.at(-1)?.phase;

  return phase === "planning" || phase === "building";
};

export const threadReducer = (state: ThreadState, action: ThreadAction) => {
  switch (action.type) {
    case "attach": {
      return {
        ...state,
        attachments: [...new Set([...state.attachments, ...action.names])],
      } satisfies ThreadState;
    }

    case "build": {
      const { reply, wireframe } = action.result;

      return updateLast(state, ({ steps }) => ({
        phase: "building",
        stepsDone: steps.length,
        wireframe,
        words: toWords(reply),
      })) satisfies ThreadState;
    }

    case "detach": {
      return {
        ...state,
        attachments: state.attachments.filter((name) => name !== action.name),
      } satisfies ThreadState;
    }

    case "edit": {
      return { ...state, draft: action.draft } satisfies ThreadState;
    }

    case "fail": {
      const words = toWords(action.message);

      return updateLast(state, () => ({
        phase: "failed",
        words,
        wordsShown: words.length,
      })) satisfies ThreadState;
    }

    case "plan": {
      return updateLast(state, () => ({ steps: action.steps, stepsDone: 0 })) satisfies ThreadState;
    }

    case "select": {
      return { ...state, selected: action.version } satisfies ThreadState;
    }

    case "send": {
      return {
        ...state,
        attachments: [],
        draft: "",
        iterations: [
          ...state.iterations,
          {
            attachments: action.attachments,
            base: state.selected,
            id: `iteration-${state.iterations.length}`,
            phase: "planning",
            prompt: action.prompt,
            repliedAt: "Just now",
            sentAt: "Just now",
            steps: [],
            stepsDone: 0,
            version: null,
            wireframe: null,
            words: [],
            wordsShown: 0,
          },
        ],
      } satisfies ThreadState;
    }

    case "settle": {
      const wireframe = state.iterations.at(-1)?.wireframe;

      if (!wireframe) {
        return state;
      }

      const version = state.versions.length;

      return {
        ...updateLast(state, ({ words }) => ({
          phase: "done",
          version,
          wordsShown: words.length,
        })),
        selected: version,
        versions: [...state.versions, wireframe],
      } satisfies ThreadState;
    }

    case "step": {
      return updateLast(state, () => ({ stepsDone: action.count })) satisfies ThreadState;
    }

    case "stop": {
      return updateLast(state, () => ({ phase: "stopped" })) satisfies ThreadState;
    }

    case "stream": {
      return updateLast(state, () => ({ wordsShown: action.count })) satisfies ThreadState;
    }

    default: {
      return state;
    }
  }
};
