"use client";

import type { Cell, RowData } from "@tanstack/react-table";

import * as React from "react";

import type { DataGridFeatures } from "../../lib/data-grid-features";

import { DataGridCellValue } from "./data-grid-cell-value";

export interface DataGridCellOverlayProps {
  rowId: string;
  columnId: string;
  renderValue: (value: unknown) => React.ReactNode;
}

export const DataGridCellOverlayContext =
  React.createContext<React.ComponentType<DataGridCellOverlayProps> | null>(null);

export function DataGridCellOverlay<TData extends RowData>({
  cell,
}: {
  cell: Cell<DataGridFeatures, TData>;
}) {
  const Overlay = React.use(DataGridCellOverlayContext);

  return Overlay ? (
    <Overlay
      rowId={cell.row.id}
      columnId={cell.column.id}
      renderValue={(value) => <DataGridCellValue cell={cell} value={value} />}
    />
  ) : null;
}
