/** Adjacent rows share a single rounded surface and hairline dividers. */
export const ROW_GROUP =
  "flex flex-col divide-y divide-foreground/6 overflow-hidden rounded-[8px] bg-muted";

export const PROP_ROW =
  "flex h-9 min-w-0 items-center justify-between gap-3 px-2.5 text-[13px] font-medium text-foreground/70";

export const ROW_LABEL = "min-w-0 truncate";

export const FIELD_SURFACE = `${PROP_ROW} transition-[background-color,box-shadow] duration-150 hover:bg-foreground/5 focus-within:bg-foreground/5 has-[input:not([type=color]):focus-visible]:ring-2 has-[input:not([type=color]):focus-visible]:ring-ring/50 has-[input:not([type=color]):focus-visible]:ring-inset`;

export const ROW_INPUT =
  "h-[26px] min-w-0 flex-1 bg-transparent text-right text-ellipsis outline-none transition-colors duration-150 focus:text-foreground placeholder:text-muted-foreground";

export const TRAVEL_EASE = "ease-[cubic-bezier(0.23,1,0.32,1)]";
