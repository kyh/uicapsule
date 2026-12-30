import { useEffect, useMemo, useSyncExternalStore } from "react";
import type { RowData, Table } from "@tanstack/react-table";

import { announce } from "../tablecn/lib/data-grid-announcer";
import type { DataGridFeatures } from "../tablecn/lib/data-grid-features";
import type { CellPosition } from "../tablecn/lib/data-grid-types";
import { getCellKey, getIsBlankValue, parseCellKey } from "../tablecn/lib/data-grid-utils";
import type { CellGeneration, GeneratedValue, GenerationStore } from "./generation-store";
import { createGenerationStore } from "./generation-store";

const SETTLE_MS = 300;
const SETTLE_STAGGER_MS = 14;
const MAX_SETTLE_DELAY_MS = 280;
const DEFAULT_CONCURRENCY = 6;

export interface GenerateRequest<TData> {
  row: TData;
  columnId: string;
  signal: AbortSignal;
}

export interface GenerationOptions<TData> {
  /** Resolves one cell's value. Rejecting marks that cell as failed, with a retry. */
  generate: (request: GenerateRequest<TData>) => Promise<GeneratedValue>;
  /** Ids of the columns that can be generated. */
  columns: string[];
  /** How many cells are generated at once. */
  concurrency?: number;
  /** Text a cell shows while its value is generating. */
  placeholder?: string;
}

const isRunning = (cell: CellGeneration | undefined) =>
  cell?.status === "queued" || cell?.status === "generating";

const isSettled = (cell: CellGeneration | undefined) =>
  cell?.status === "accepted" || cell?.status === "rejected";

const createRunner = <TData extends RowData>() => {
  const store = createGenerationStore();
  let table: Table<DataGridFeatures, TData> | null = null;
  let options: GenerationOptions<TData> | undefined;
  const controllers = new Map<string, AbortController>();

  const clearLater = (keys: string[], delay: number) => {
    const settled = keys.map((key) => [key, store.get(key)] as const);

    setTimeout(() => {
      store.update(
        settled.flatMap(([key, cell]) => (store.get(key) === cell ? [[key, null] as const] : [])),
      );
    }, delay);
  };

  const abort = (keys: string[]) => {
    for (const key of keys) {
      controllers.get(key)?.abort();
      controllers.delete(key);
    }
  };

  const runCell = async (key: string) => {
    const { rowId, columnId } = parseCellKey(key);
    const row = table?.getCoreRowModel().rowsById[rowId]?.original;
    const generate = options?.generate;

    if (row === undefined || !generate) {
      store.update([[key, null]]);

      return;
    }

    const controller = new AbortController();
    const { signal } = controller;
    controllers.set(key, controller);
    store.update([[key, { status: "generating" }]]);

    try {
      const value = await generate({ columnId, row, signal });

      if (!signal.aborted) {
        store.update([[key, { status: "proposed", value }]]);
      }
    } catch (error) {
      if (!signal.aborted) {
        const message = error instanceof Error ? error.message : "Couldn't generate this cell";
        store.update([[key, { message, status: "failed" }]]);
      }
    }

    if (controllers.get(key) === controller) {
      controllers.delete(key);
    }
  };

  const pump = () => {
    const limit = options?.concurrency ?? DEFAULT_CONCURRENCY;
    const free = Math.max(0, limit - controllers.size);

    for (const key of store.keys("queued").slice(0, free)) {
      void (async () => {
        await runCell(key);
        pump();
        const { failed, generating, proposed, queued } = store.getSummary();

        if (generating + queued === 0 && proposed + failed > 0) {
          const failures = failed > 0 ? `, ${failed} failed` : "";
          announce(
            `${proposed} ${proposed === 1 ? "suggestion" : "suggestions"} ready to review${failures}`,
          );
        }
      })();
    }
  };

  const canGenerate = (columnId: string) =>
    options?.columns.includes(columnId) === true &&
    table?.getColumn(columnId)?.getCanEdit() === true;

  const dismiss = (keys: string[]) => {
    const stale = keys.filter((key) => {
      const cell = store.get(key);

      return cell !== undefined && !isSettled(cell);
    });

    abort(stale);
    store.update(stale.map((key) => [key, null]));
    pump();
  };

  const getSelection = () => {
    if (!table) {
      return [];
    }

    const columnIds = options?.columns ?? [];

    return table.getHasRowSelection()
      ? table
          .getSelectedRowModel()
          .rows.flatMap((row) => columnIds.map((columnId) => ({ columnId, rowId: row.id })))
      : table.getSelectedCells();
  };

  return {
    accept: (keys: string[]) => {
      const updates: (CellPosition & { value: GeneratedValue })[] = [];
      const accepted: (readonly [string, CellGeneration])[] = [];

      for (const key of keys) {
        const cell = store.get(key);

        if (cell?.status === "proposed") {
          const settleDelay = Math.min(accepted.length * SETTLE_STAGGER_MS, MAX_SETTLE_DELAY_MS);
          updates.push({ ...parseCellKey(key), value: cell.value });
          accepted.push([key, { settleDelay, status: "accepted", value: cell.value }]);
        }
      }

      if (updates.length === 0) {
        return;
      }

      store.update(accepted);
      table?.updateCells(updates);

      clearLater(
        accepted.map(([key]) => key),
        SETTLE_MS + MAX_SETTLE_DELAY_MS,
      );
    },
    connect: (
      nextTable: Table<DataGridFeatures, TData>,
      nextOptions: GenerationOptions<TData> | undefined,
    ) => {
      table = nextTable;
      options = nextOptions;
    },
    discard: ({ cells, rowIds }: { cells: CellPosition[]; rowIds: string[] }) => {
      const removed = new Set(rowIds);

      dismiss([
        ...cells.map(({ columnId, rowId }) => getCellKey(rowId, columnId)),
        ...(removed.size > 0
          ? store
              .keys("queued", "generating", "proposed", "failed")
              .filter((key) => removed.has(parseCellKey(key).rowId))
          : []),
      ]);
    },
    dispose: () => {
      abort([...controllers.keys()]);
    },
    reject: (keys: string[]) => {
      const rejected = keys.filter((key) => {
        const status = store.get(key)?.status;

        return status === "proposed" || status === "failed";
      });

      store.update(rejected.map((key) => [key, { status: "rejected" }]));
      clearLater(rejected, SETTLE_MS);
    },
    retry: (keys: string[]) => {
      store.update(keys.map((key) => [key, { status: "queued" }]));
      pump();
    },
    start: () => {
      const selection = getSelection();
      const targets = selection.filter(({ columnId }) => canGenerate(columnId));
      const rowsById = table?.getCoreRowModel().rowsById ?? {};

      const blank = targets.filter(({ columnId, rowId }) =>
        getIsBlankValue(rowsById[rowId]?.getValue(columnId)),
      );

      const keys = (blank.length > 0 ? blank : targets)
        .map(({ columnId, rowId }) => getCellKey(rowId, columnId))
        .filter((key) => !isRunning(store.get(key)) && store.get(key)?.status !== "proposed");

      if (keys.length === 0) {
        if (selection.length === 0) {
          return "nothing-selected";
        }

        return targets.length === 0 ? "wrong-column" : "in-progress";
      }

      store.update(keys.map((key) => [key, { status: "queued" }]));
      pump();

      return "started";
    },
    store,
    stop: () => {
      const running = store.keys("queued", "generating");
      abort(running);
      store.update(running.map((key) => [key, null]));
    },
  };
};

export const useGeneration = <TData extends RowData>() => {
  const generation = useMemo(() => createRunner<TData>(), []);

  useEffect(() => generation.dispose, [generation]);

  return generation;
};

export type Generation = Pick<
  ReturnType<typeof createRunner>,
  "accept" | "reject" | "retry" | "stop" | "store"
>;

export const useGenerationSummary = (store: GenerationStore) =>
  useSyncExternalStore(store.subscribe, store.getSummary, store.getSummary);
