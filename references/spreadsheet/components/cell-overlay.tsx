"use client";

import { createContext, use } from "react";
import type { ReactElement } from "react";
import type { Cell, RowData } from "@tanstack/react-table";

import type { DataGridFeatures } from "../tablecn/lib/data-grid-features";

export interface CellOverlayProps<TData extends RowData> {
  cell: Cell<DataGridFeatures, TData>;
}

/** Draws over a grid cell's own value. */
export type RenderCellOverlay = <TData extends RowData>(
  cell: CellOverlayProps<TData>["cell"],
) => ReactElement;

export const CellOverlayContext = createContext<RenderCellOverlay | null>(null);

/** The slot `tablecn.patch` adds to every grid cell. */
export const CellOverlay = <TData extends RowData>({ cell }: CellOverlayProps<TData>) =>
  use(CellOverlayContext)?.(cell) ?? null;
