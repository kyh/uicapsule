"use client";

import type { ComponentProps } from "react";
import { cn } from "cn";

import { useSpreadsheetStore } from "../lib/spreadsheet-store";

export type StatusBarProps = ComponentProps<"div">;

export const StatusBar = ({ className, ...props }: StatusBarProps) => (
  <div
    data-slot="status-bar"
    className={cn(
      "text-(--muted-foreground) bg-(--background) dark:bg-(--background)/95 sticky bottom-0 flex items-center justify-between border-t p-2 text-xs",
      className,
    )}
    {...props}
  />
);

export type StatusBarSectionProps = ComponentProps<"div">;

export const StatusBarSection = ({ className, ...props }: StatusBarSectionProps) => (
  <div
    data-slot="status-bar-section"
    className={cn("flex flex-1 items-center gap-2", className)}
    {...props}
  />
);

export const StatusBarMessage = () => {
  const editingCell = useSpreadsheetStore((state) => state.editingCell);
  const selectedCells = useSpreadsheetStore((state) => state.selectedCells);
  const data = useSpreadsheetStore((state) => state.data);
  const selectedCellsCount = selectedCells.size;

  if (editingCell) {
    const rowIndex = data.findIndex((row) => row.id === editingCell.rowId);
    const displayRowNumber = rowIndex === -1 ? "?" : rowIndex + 1;

    return (
      <span data-slot="status-bar-message">
        Editing row {displayRowNumber}, column {editingCell.columnId}
      </span>
    );
  }

  if (selectedCellsCount > 0) {
    return (
      <span data-slot="status-bar-message">
        Selected: {selectedCellsCount} cell
        {selectedCellsCount > 1 ? "s" : ""}
      </span>
    );
  }

  return <span data-slot="status-bar-message">Click a cell to select</span>;
};

export const StatusBarSummary = () => {
  const data = useSpreadsheetStore((state) => state.data);
  const columnCount = Object.keys(data[0] ?? {}).filter((key) => key !== "id").length;

  return (
    <span data-slot="status-bar-summary">
      {data.length} {data.length === 1 ? "row" : "rows"} × {columnCount} columns
    </span>
  );
};
