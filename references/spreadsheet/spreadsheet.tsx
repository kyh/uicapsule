"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { ComponentProps, KeyboardEvent, ReactNode } from "react";
import { cn } from "cn";
import { Sparkles, Trash2 } from "lucide-react";
import type { ColumnDef, Row, RowData, Table } from "@tanstack/react-table";
import { toast } from "sonner";
import "./spreadsheet.css";

import { GeneratedCell, GenerationContext } from "./components/generated-cell";
import { ReviewBar } from "./components/review-bar";
import { StatusBar } from "./components/status-bar";
import type { GenerationOptions } from "./lib/use-generation";
import { useGeneration } from "./lib/use-generation";
import { DataGrid } from "./tablecn/components/data-grid/data-grid";
import { getDataGridActionsColumn } from "./tablecn/components/data-grid/data-grid-actions-column";
import { DataGridCellOverlayContext } from "./tablecn/components/data-grid/data-grid-cell-overlay";
import { DataGridFilterMenu } from "./tablecn/components/data-grid/data-grid-filter-menu";
import { DataGridKeyboardShortcuts } from "./tablecn/components/data-grid/data-grid-keyboard-shortcuts";
import { DataGridRowHeightMenu } from "./tablecn/components/data-grid/data-grid-row-height-menu";
import { getDataGridSelectColumn } from "./tablecn/components/data-grid/data-grid-select-column";
import { DataGridSortMenu } from "./tablecn/components/data-grid/data-grid-sort-menu";
import { DataGridViewMenu } from "./tablecn/components/data-grid/data-grid-view-menu";
import { Button } from "./tablecn/components/ui/button";
import { DropdownMenuItem } from "./tablecn/components/ui/dropdown-menu";
import type { UseDataGridProps } from "./tablecn/hooks/use-data-grid";
import { useDataGrid } from "./tablecn/hooks/use-data-grid";
import type { DataGridFeatures } from "./tablecn/lib/data-grid-features";
import { getFilterFn } from "./tablecn/lib/data-grid-filters";
import type { DataChangeDetails } from "./tablecn/lib/data-grid-types";
import { getCellElement, getCellKey } from "./tablecn/lib/data-grid-utils";

const NOTHING_TO_ENRICH = {
  "in-progress": "These cells already have suggestions",
  "nothing-selected": "Select cells to enrich",
  "wrong-column": "This column can't be enriched",
};

const MIN_GRID_HEIGHT = 200;
const PINNED_COLUMNS = { end: ["actions"], start: ["select"] };

export type SpreadsheetColumn<TData extends RowData> = ColumnDef<DataGridFeatures, TData>;

interface SpreadsheetOwnProps<TData extends RowData> {
  data: TData[];
  columns: SpreadsheetColumn<TData>[];
  getRowId: (row: TData) => string;
  onDataChange: (data: TData[], details: DataChangeDetails<TData>) => void;
  /** Turns on the Add row footer, and Shift + Enter for a row below. */
  createRow?: UseDataGridProps<TData>["createRow"];
  uploadFiles?: UseDataGridProps<TData>["uploadFiles"];
  /** Turns on Enrich: who writes the cells, and which columns they may fill. */
  generation?: GenerationOptions<TData>;
  enrichLabel?: string;
  /** More items for a row's menu, above Delete. */
  rowActions?: (row: Row<DataGridFeatures, TData>) => ReactNode;
  showRowNumbers?: boolean;
  showRowActions?: boolean;
  showStatusBar?: boolean;
}

export type SpreadsheetProps<TData extends RowData> = SpreadsheetOwnProps<TData> &
  Omit<ComponentProps<"div">, keyof SpreadsheetOwnProps<TData> | "children">;

interface RowMenuProps<TData extends RowData> {
  row: Row<DataGridFeatures, TData>;
  table: Table<DataGridFeatures, TData>;
  children?: ReactNode;
}

const RowMenu = <TData extends RowData>({ row, table, children }: RowMenuProps<TData>) => (
  <>
    {children}
    <DropdownMenuItem
      variant="destructive"
      onClick={() => {
        table.deleteRows([row.id]);
      }}
    >
      <Trash2 />
      Delete
    </DropdownMenuItem>
  </>
);

const createActionsColumn = <TData extends RowData>(
  rowActions: SpreadsheetOwnProps<TData>["rowActions"],
) =>
  getDataGridActionsColumn<TData>({
    actions: (context) => <RowMenu {...context}>{rowActions?.(context.row)}</RowMenu>,
  });

const useElementHeight = () => {
  const ref = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(MIN_GRID_HEIGHT);

  useLayoutEffect(() => {
    const element = ref.current;

    if (!element) {
      return () => null;
    }

    const measure = () => {
      setHeight(Math.max(MIN_GRID_HEIGHT, element.clientHeight));
    };

    const observer = new ResizeObserver(measure);

    measure();

    observer.observe(element);

    return () => {
      observer.disconnect();
    };
  }, []);

  return [ref, height] as const;
};

export const Spreadsheet = <TData extends RowData>({
  data,
  columns,
  getRowId,
  onDataChange,
  createRow,
  uploadFiles,
  generation: generationOptions,
  enrichLabel = "Enrich",
  rowActions,
  showRowNumbers = true,
  showRowActions = true,
  showStatusBar = true,
  className,
  "aria-label": ariaLabel = "Spreadsheet",
  ...props
}: SpreadsheetProps<TData>) => {
  const [gridAreaRef, gridHeight] = useElementHeight();
  const generation = useGeneration<TData>();
  const { connect, discard, start, store } = generation;
  const canGenerate = generationOptions !== undefined;

  const gridColumns = useMemo(() => {
    const filterFn = getFilterFn<TData>();

    return [
      getDataGridSelectColumn<TData>({ enableRowMarkers: showRowNumbers }),
      ...columns.map((column) => ({ filterFn, ...column })),
      ...(showRowActions ? [createActionsColumn(rowActions)] : []),
    ];
  }, [columns, rowActions, showRowActions, showRowNumbers]);

  const { table, ...grid } = useDataGrid<TData>({
    columns: gridColumns,
    createRow,
    data,
    enablePaste: true,
    enableRowDeletion: true,
    enableSearch: true,
    getRowId,
    initialState: { columnPinning: PINNED_COLUMNS },
    onDataChange: (nextData, details) => {
      onDataChange(nextData, details);
      discard({ cells: details.changes, rowIds: details.removedRows.map(getRowId) });
    },
    uploadFiles,
  });

  useEffect(() => {
    connect(table, generationOptions);
  }, [connect, generationOptions, table]);

  const focusGrid = useCallback(() => {
    const area = gridAreaRef.current;
    const cell = table.getFocusedCell();

    if (area && cell) {
      const element =
        getCellElement(area, cell.row.id, cell.column.id) ??
        area.querySelector<HTMLElement>('[data-slot="data-grid"]');

      element?.focus({ preventScroll: true });
    }
  }, [gridAreaRef, table]);

  const enrich = useCallback(() => {
    const result = start();

    if (result !== "started") {
      toast.info(NOTHING_TO_ENRICH[result], { id: "spreadsheet-enrich" });
    }

    focusGrid();
  }, [focusGrid, start]);

  const contextMenuItems = useCallback(
    () =>
      canGenerate
        ? {
            start: (
              <DropdownMenuItem onClick={enrich}>
                <Sparkles />
                {enrichLabel}
              </DropdownMenuItem>
            ),
          }
        : undefined,
    [canGenerate, enrich, enrichLabel],
  );

  const reviewWithKeys = (event: KeyboardEvent<HTMLDivElement>) => {
    const isAccept = event.key === "Enter";
    const isReject = event.key === "Backspace" || event.key === "Delete";
    const hasModifier = event.metaKey || event.ctrlKey || event.altKey || event.shiftKey;
    const isInGrid = event.target instanceof HTMLElement && event.target.role === "gridcell";

    if ((!isAccept && !isReject) || hasModifier || !isInGrid || table.getEditingCell()) {
      return;
    }

    const open = new Set(store.keys("proposed", ...(isReject ? (["failed"] as const) : [])));

    const keys =
      open.size > 0
        ? table
            .getSelectedCells()
            .map(({ columnId, rowId }) => getCellKey(rowId, columnId))
            .filter((key) => open.has(key))
        : [];

    if (keys.length === 0) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();

    if (isAccept) {
      generation.accept(keys);
    } else {
      generation.reject(keys);
    }

    if (keys.length === 1) {
      table.navigate("down");
    }
  };

  const generationContext = useMemo(
    () => ({ generation, placeholder: generationOptions?.placeholder ?? "Generating..." }),
    [generation, generationOptions?.placeholder],
  );

  return (
    <div
      {...props}
      data-slot="spreadsheet"
      className={cn(
        "spreadsheet relative flex min-h-0 flex-col gap-2 bg-(--background) p-2",
        className,
      )}
    >
      <div
        data-grid-popover=""
        role="toolbar"
        aria-label="Spreadsheet tools"
        className="flex shrink-0 flex-wrap items-center gap-2"
      >
        {canGenerate && (
          <Button variant="outline" onClick={enrich}>
            <Sparkles />
            {enrichLabel}
          </Button>
        )}
        <span className="flex flex-wrap items-center gap-2 sm:ms-auto">
          <DataGridFilterMenu table={table} align="end" />
          <DataGridSortMenu table={table} align="end" />
          <DataGridRowHeightMenu table={table} align="end" />
          <DataGridViewMenu table={table} align="end" />
        </span>
      </div>
      <DataGridKeyboardShortcuts table={table} />
      <GenerationContext value={generationContext}>
        <DataGridCellOverlayContext value={canGenerate ? GeneratedCell : null}>
          <div ref={gridAreaRef} className="min-h-0 flex-1" onKeyDownCapture={reviewWithKeys}>
            <DataGrid
              {...grid}
              table={table}
              height={gridHeight}
              contextMenuItems={contextMenuItems}
              aria-label={ariaLabel}
            />
          </div>
        </DataGridCellOverlayContext>
      </GenerationContext>
      {canGenerate && <ReviewBar generation={generation} onAction={focusGrid} />}
      {showStatusBar && <StatusBar table={table} />}
    </div>
  );
};
