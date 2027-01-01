"use client";

import { createContext, use, useCallback, useMemo, useSyncExternalStore } from "react";
import type { CSSProperties, MouseEvent } from "react";
import type { RowData } from "@tanstack/react-table";
import { Check, RotateCw, X } from "lucide-react";
import { cn } from "cn";

import type { GeneratedValue } from "../lib/generation-store";
import type { Generation } from "../lib/use-generation";
import { getPreviewContent } from "../tablecn/components/data-grid/data-grid-cell-preview";
import { getCellKey } from "../tablecn/lib/data-grid-utils";
import type { CellOverlayProps, RenderCellOverlay } from "./cell-overlay";

interface GenerationContextValue {
  generation: Generation;
  placeholder: string;
}

export const GenerationContext = createContext<GenerationContextValue | null>(null);

const useGenerationContext = () => {
  const context = use(GenerationContext);

  if (!context) {
    throw new Error("GeneratedCell must be rendered within Spreadsheet");
  }

  return context;
};

const keepGridFocus = (event: MouseEvent) => {
  event.preventDefault();
  event.stopPropagation();
};

const ACTION_CLASS =
  "flex size-6 items-center justify-center rounded-md text-(--muted-foreground) transition-colors duration-100 after:absolute after:inset-y-[-6px] after:w-6 hover:bg-(--muted) hover:text-(--foreground) active:scale-95 [&>svg]:size-3.5";

const CellValue = <TData extends RowData>({
  cell,
  value,
}: CellOverlayProps<TData> & { value: GeneratedValue }) => {
  const { className, content } = getPreviewContent({
    cell,
    cellFormat: { locale: cell.table.options.locale },
    rowHeight: cell.table.getRowHeight(),
    value,
    width: cell.column.getSize(),
  });

  return <div className={cn("size-full", className)}>{content}</div>;
};

const GeneratedCell = <TData extends RowData>({ cell: gridCell }: CellOverlayProps<TData>) => {
  const { generation, placeholder } = useGenerationContext();
  const { store } = generation;
  const key = getCellKey(gridCell.row.id, gridCell.column.id);

  const subscribe = useCallback(
    (listener: () => void) => store.subscribeCell(key, listener),
    [store, key],
  );

  const getCell = () => store.get(key);
  const cell = useSyncExternalStore(subscribe, getCell, getCell);

  const style = useMemo<(CSSProperties & { "--settle-delay"?: string }) | undefined>(
    () => (cell?.status === "accepted" ? { "--settle-delay": `${cell.settleDelay}ms` } : undefined),
    [cell],
  );

  if (!cell) {
    return null;
  }

  const isProposed = cell.status === "proposed";
  const hasActions = isProposed || cell.status === "failed";

  return (
    <div
      data-slot="spreadsheet-generated"
      data-status={cell.status}
      className={cn(
        "spreadsheet-generated group/generated absolute inset-0 overflow-hidden px-2 pt-1.75 pb-2",
        (cell.status === "accepted" || cell.status === "rejected") && "pointer-events-none",
      )}
      style={style}
    >
      {cell.status === "queued" && (
        <span className="spreadsheet-queued mt-1.5 block h-2 w-3/5 max-w-24 rounded-full bg-(--foreground)/10">
          <span className="sr-only">Queued</span>
        </span>
      )}
      {cell.status === "generating" && (
        <span className="spreadsheet-generating block w-fit max-w-full truncate">
          {placeholder}
        </span>
      )}
      {(isProposed || cell.status === "accepted") && (
        <div
          className={cn(
            "size-full",
            isProposed && "spreadsheet-reveal in-data-focused:pe-15 group-hover/generated:pe-15",
          )}
          title={cell.value?.toString()}
        >
          {isProposed && <span className="sr-only">Suggestion: </span>}
          <CellValue cell={gridCell} value={cell.value} />
        </div>
      )}
      {cell.status === "failed" && (
        <span
          className="block truncate text-(--destructive) in-data-focused:pe-13 group-hover/generated:pe-13"
          title={cell.message}
        >
          {cell.message}
        </span>
      )}
      {hasActions && (
        <span className="spreadsheet-generated-actions absolute end-1 top-1/2 flex -translate-y-1/2 rounded-lg bg-(--background) p-0.5 opacity-0 shadow-sm ring-1 ring-(--foreground)/10 transition-opacity duration-100 group-hover/generated:opacity-100 in-data-focused:opacity-100">
          {isProposed ? (
            <button
              type="button"
              tabIndex={-1}
              aria-label="Accept suggestion"
              className={cn(
                ACTION_CLASS,
                "relative text-(--generated-ink) hover:text-(--generated-ink)",
              )}
              onMouseDown={keepGridFocus}
              onClick={() => {
                generation.accept([key]);
              }}
            >
              <Check strokeWidth={2.5} />
            </button>
          ) : (
            <button
              type="button"
              tabIndex={-1}
              aria-label="Try again"
              className={cn(ACTION_CLASS, "relative")}
              onMouseDown={keepGridFocus}
              onClick={() => {
                generation.retry([key]);
              }}
            >
              <RotateCw />
            </button>
          )}
          <button
            type="button"
            tabIndex={-1}
            aria-label={isProposed ? "Reject suggestion" : "Dismiss"}
            className={cn(ACTION_CLASS, "relative")}
            onMouseDown={keepGridFocus}
            onClick={() => {
              generation.reject([key]);
            }}
          >
            <X />
          </button>
        </span>
      )}
    </div>
  );
};

export const renderGeneratedCell: RenderCellOverlay = (cell) => <GeneratedCell cell={cell} />;
