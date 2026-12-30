"use client";

import type { ReactTable, RowData } from "@tanstack/react-table";

import type { DataGridFeatures } from "../tablecn/lib/data-grid-features";

const plural = (count: number, noun: string) =>
  `${count.toLocaleString("en-US")} ${count === 1 ? noun : `${noun}s`}`;

interface StatusBarProps<TData extends RowData> {
  table: ReactTable<DataGridFeatures, TData, unknown>;
}

export const StatusBar = <TData extends RowData>({ table }: StatusBarProps<TData>) => (
  <div
    data-slot="spreadsheet-status-bar"
    className="flex h-8 shrink-0 items-center justify-between gap-4 px-1 text-xs whitespace-nowrap text-(--muted-foreground) tabular-nums"
  >
    <table.Subscribe
      selector={(state) => {
        if (state.editingCell) {
          return "Editing";
        }

        const rowCount = table.getSelectedRowIds().length;

        if (rowCount > 0) {
          return `${plural(rowCount, "row")} selected`;
        }

        const cellCount = table.getSelectedRangeCellCount() || (table.getFocusedCell() ? 1 : 0);

        return cellCount > 0 ? `${plural(cellCount, "cell")} selected` : "Select cells to enrich";
      }}
    >
      {(message) => <span className="truncate">{message}</span>}
    </table.Subscribe>
    <table.Subscribe
      selector={() => {
        const shown = table.getRowModel().rows.length;
        const total = table.getCoreRowModel().rows.length;

        return shown === total ? plural(total, "row") : `${shown} of ${plural(total, "row")}`;
      }}
    >
      {(message) => <span>{message}</span>}
    </table.Subscribe>
  </div>
);
