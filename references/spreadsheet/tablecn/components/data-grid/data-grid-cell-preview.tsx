import type { Cell, ColumnPinningPosition, RowData } from "@tanstack/react-table";

import { cn } from "cn";

import type { DataGridFeatures } from "../../lib/data-grid-features";
import type { RowHeightValue } from "../../lib/data-grid-types";

import { CELL_TINTS, getCellLayoutStyle } from "../../lib/data-grid-utils";
import { useCellFormat, useCellValue } from "./data-grid-cell";
import { DataGridCellOverlay } from "./data-grid-cell-overlay";
import { getPreviewContent } from "./data-grid-cell-value";

interface DataGridCellPreviewProps<TData extends RowData> {
  cell: Cell<DataGridFeatures, TData>;
  columnIndex: number;
  width: number;
  rowHeight: RowHeightValue;
  isSelected: boolean;
  isSearchMatch: boolean;
  isActiveSearchMatch: boolean;
  readOnly: boolean;
  pinned: ColumnPinningPosition;
  pinnedOffset: number;
  grow: boolean;
  showStartBorder: boolean;
  showEndBorder: boolean;
}

export function DataGridCellPreview<TData extends RowData>({
  cell,
  columnIndex,
  width,
  rowHeight,
  isSelected,
  isSearchMatch,
  isActiveSearchMatch,
  readOnly,
  pinned,
  pinnedOffset,
  grow,
  showStartBorder,
  showEndBorder,
}: DataGridCellPreviewProps<TData>) {
  const value = useCellValue(cell);
  const cellFormat = useCellFormat(cell.table);
  const { className, content } = getPreviewContent({
    cell,
    value,
    cellFormat,
    width,
    rowHeight,
  });
  const columnId = cell.column.id;
  const isTinted = isSelected || isSearchMatch || isActiveSearchMatch;

  return (
    <div
      role="gridcell"
      aria-colindex={columnIndex + 1}
      aria-selected={isSelected}
      aria-readonly={readOnly || undefined}
      data-slot="data-grid-cell"
      data-preview=""
      data-pinned={pinned || undefined}
      data-row-id={cell.row.id}
      data-column-id={columnId}
      className={cn("h-full cursor-default px-2 pt-1.75 pb-2 text-start text-sm", className, {
        grow,
        "border-s": showStartBorder,
        "border-e": showEndBorder,
        "bg-(--background)": !isTinted,
        [CELL_TINTS.tinted]: isTinted,
        [CELL_TINTS.selected]: isSelected,
        [CELL_TINTS.activeSearchMatch]: isActiveSearchMatch && !isSelected,
        [CELL_TINTS.searchMatch]: isSearchMatch && !isActiveSearchMatch && !isSelected,
        [CELL_TINTS.darkActiveSearchMatch]: isActiveSearchMatch,
        [CELL_TINTS.darkSearchMatch]: isSearchMatch && !isActiveSearchMatch,
      })}
      style={getCellLayoutStyle({ width, pinned, pinnedOffset })}
    >
      {content}
      <DataGridCellOverlay key={cell.row.id} cell={cell} />
    </div>
  );
}
