/** What a generated cell can hold. */
export type GeneratedValue = string | number | boolean | string[] | null;

export type CellGeneration =
  | { status: "queued" | "generating" | "rejected" }
  | { status: "failed"; message: string }
  | { status: "proposed"; value: GeneratedValue }
  | { status: "accepted"; value: GeneratedValue; settleDelay: number };

export interface GenerationSummary {
  queued: number;
  generating: number;
  proposed: number;
  failed: number;
}

const EMPTY_SUMMARY: GenerationSummary = { failed: 0, generating: 0, proposed: 0, queued: 0 };

const isCounted = (status: CellGeneration["status"]): status is keyof GenerationSummary =>
  Object.hasOwn(EMPTY_SUMMARY, status);

export const createGenerationStore = () => {
  const cells = new Map<string, CellGeneration>();
  const cellListeners = new Map<string, Set<() => void>>();
  const summaryListeners = new Set<() => void>();
  let summary = EMPTY_SUMMARY;

  const refreshSummary = () => {
    const next = { ...EMPTY_SUMMARY };

    for (const { status } of cells.values()) {
      if (isCounted(status)) {
        next[status] += 1;
      }
    }

    summary = next;

    for (const listener of summaryListeners) {
      listener();
    }
  };

  return {
    get: (key: string) => cells.get(key),
    getSummary: () => summary,
    keys: (...statuses: CellGeneration["status"][]) =>
      [...cells].flatMap(([key, cell]) => (statuses.includes(cell.status) ? [key] : [])),
    subscribe: (listener: () => void) => {
      summaryListeners.add(listener);

      return () => {
        summaryListeners.delete(listener);
      };
    },
    subscribeCell: (key: string, listener: () => void) => {
      const listeners = cellListeners.get(key) ?? new Set();
      listeners.add(listener);
      cellListeners.set(key, listeners);

      return () => {
        listeners.delete(listener);

        if (listeners.size === 0) {
          cellListeners.delete(key);
        }
      };
    },
    update: (entries: Iterable<readonly [key: string, cell: CellGeneration | null]>) => {
      const touched: string[] = [];

      for (const [key, cell] of entries) {
        if (cell) {
          cells.set(key, cell);
        } else {
          cells.delete(key);
        }

        touched.push(key);
      }

      if (touched.length === 0) {
        return;
      }

      refreshSummary();

      for (const key of touched) {
        for (const listener of cellListeners.get(key) ?? []) {
          listener();
        }
      }
    },
  };
};

export type GenerationStore = ReturnType<typeof createGenerationStore>;
