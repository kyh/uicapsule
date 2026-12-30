"use client";

import type { MouseEvent, ReactNode } from "react";
import { cn } from "cn";
import { flexRender } from "@tanstack/react-table";

import type { SpreadsheetRow } from "../lib/spreadsheet-store";
import type { SpreadsheetFeatures } from "../lib/spreadsheet-utils";
import type { Table } from "@tanstack/react-table";
import type { VirtualItem } from "@tanstack/react-virtual";

interface TableBodyProps {
  virtualItems: VirtualItem[];
  table: Table<SpreadsheetFeatures, SpreadsheetRow>;
  selectedCells: Set<string>;
  getRowCells: (rowId: string) => string[];
  handleMouseDown: (e: MouseEvent, rowId: string, columnId: string) => void;
  handleMouseMove: (e: MouseEvent, rowId: string, columnId: string) => void;
  showRowNumbers?: boolean;
  renderRowNumber?: (rowIndex: number) => ReactNode;
  renderRowActions?: (row: SpreadsheetRow, rowIndex: number) => ReactNode;
}

export const TableBody = ({
  virtualItems,
  table,
  selectedCells,
  getRowCells,
  handleMouseDown,
  handleMouseMove,
  showRowNumbers = true,
  renderRowNumber,
  renderRowActions,
}: TableBodyProps) => (
  <>
    {virtualItems.map((virtualRow) => {
      const row = table.getRowModel().rows[virtualRow.index];
      const rowIndex = virtualRow.index;
      const rowId = row?.original?.id;

      if (row === undefined || rowId === undefined || rowId === "") {
        return null;
      }

      const rowCells = getRowCells(rowId);
      const isRowSelected = rowCells.every((cell) => selectedCells.has(cell));

      return (
        <div
          key={row.id}
          data-slot="spreadsheet-row"
          className={cn(
            "hover:bg-(--muted)/30 dark:hover:bg-(--muted)/20 absolute top-0 left-0 w-full transition-colors",
            isRowSelected && "bg-(--muted)/50 dark:bg-(--muted)/40",
          )}
          style={{
            height: `${virtualRow.size}px`,
            transform: `translateY(${virtualRow.start}px)`,
          }}
        >
          <div className="flex h-full">
            {showRowNumbers && (
              <div
                role="presentation"
                data-row-number
                className={cn(
                  "border-(--border) bg-(--muted)/30 text-(--muted-foreground) hover:bg-(--muted)/50 dark:hover:bg-(--muted)/40 flex h-9 w-12 shrink-0 cursor-default items-center justify-center border-r border-b font-mono text-xs transition-colors",
                  isRowSelected && "bg-(--muted) dark:bg-(--muted)/80",
                )}
                onMouseDown={(e) => {
                  handleMouseDown(e, rowId, "");
                }}
                onMouseMove={(e) => {
                  handleMouseMove(e, rowId, "");
                }}
              >
                {renderRowNumber ? renderRowNumber(rowIndex) : rowIndex + 1}
              </div>
            )}
            {row.getVisibleCells().map((cell) => {
              const cellKey = `${rowId}:${cell.column.id}`;
              const isCellSelected = selectedCells.has(cellKey);

              return (
                <div
                  key={cell.id}
                  data-slot="spreadsheet-cell"
                  role="presentation"
                  className={cn(
                    "border-(--border) relative flex h-9 shrink-0 cursor-default items-center border-r border-b transition-colors",
                    isCellSelected && "bg-(--selection)",
                  )}
                  style={{
                    width: `calc(var(--col-${cell.column.id}-size) * 1px)`,
                  }}
                  onMouseDown={(e) => {
                    handleMouseDown(e, rowId, cell.column.id);
                  }}
                  onMouseMove={(e) => {
                    handleMouseMove(e, rowId, cell.column.id);
                  }}
                >
                  {flexRender(cell.column.columnDef.cell, cell.getContext())}
                </div>
              );
            })}
            {renderRowActions && (
              <div className="border-(--border) flex h-9 shrink-0 items-center justify-center border-b">
                {renderRowActions(row.original, rowIndex)}
              </div>
            )}
          </div>
        </div>
      );
    })}
  </>
);
