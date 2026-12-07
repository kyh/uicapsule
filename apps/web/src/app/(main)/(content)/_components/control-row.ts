/**
 * One control's row: its name in a left column, the control filling the right. Long names wrap
 * to a second line rather than squeezing the control.
 */
export const PROP_ROW = "grid min-h-8 grid-cols-[minmax(0,2fr)_minmax(0,3fr)] items-center gap-3";

/** A control's name in the row's left column. */
export const ROW_LABEL =
  "line-clamp-2 text-[13px] leading-tight text-muted-foreground text-pretty break-words";

/** The 32px rounded surface every control sits on, in the row's right column. */
export const ROW_SURFACE = "h-8 rounded-md bg-foreground/5";

/**
 * A surface holding an editable field, highlighted and ringed while the field has keyboard focus.
 * A color swatch on the surface carries its own ring, so it does not ring the surface.
 */
export const FIELD_SURFACE = `${ROW_SURFACE} flex min-w-0 items-center gap-2 px-2.5 transition-[background-color,box-shadow] duration-150 hover:bg-foreground/[0.08] has-[input:not([type=color]):focus-visible]:bg-foreground/10 has-[input:not([type=color]):focus-visible]:ring-2 has-[input:not([type=color]):focus-visible]:ring-ring/50 has-[input:not([type=color]):focus-visible]:ring-inset`;

/** The borderless text a surface edits in place; the caret is the one orange mark at rest. */
export const ROW_INPUT =
  "min-w-0 flex-1 bg-transparent text-[13px] text-foreground caret-primary outline-none transition-colors duration-150 placeholder:text-foreground/40";

/** Ease shared by everything in the panel that travels: pills, handles, fills. */
export const TRAVEL_EASE = "ease-[cubic-bezier(0.23,1,0.32,1)]";
