/** Adjacent rows share a single rounded surface and hairline dividers. */
export const ROW_GROUP =
  "flex flex-col divide-y divide-foreground/6 overflow-hidden rounded-lg bg-muted";

export const PROP_ROW =
  "flex h-9 min-w-0 items-center justify-between gap-3 px-2.5 text-(length:--text-ui) text-foreground/80";

export const ROW_LABEL = "min-w-0 truncate";

export const FIELD_SURFACE = `${PROP_ROW} transition-[background-color,box-shadow] duration-150 hover:bg-foreground/5 focus-within:bg-foreground/5 has-[input:not([type=color]):focus-visible]:ring-2 has-[input:not([type=color]):focus-visible]:ring-ring/50 has-[input:not([type=color]):focus-visible]:ring-inset`;
