import type { ComponentProps } from "react";
import { cn } from "cn";

import { PROP_ROW } from "#/components/control-row.ts";

type ButtonProps = Omit<ComponentProps<"button">, "type">;

/** A whole row of the props panel that presses. */
export const RowButton = ({ className, ...props }: ButtonProps) => (
  <button
    type="button"
    className={cn(
      PROP_ROW,
      "hover:bg-foreground/5 hover:text-foreground focus-visible:ring-ring/50 active:bg-foreground/10 w-full cursor-pointer transition-colors outline-none focus-visible:ring-2 focus-visible:ring-inset",
      className,
    )}
    {...props}
  />
);

/** The picked colour at the end of a row, which opens its picker. */
export const ColorSwatchButton = ({ className, ...props }: ButtonProps) => (
  <button
    type="button"
    className={cn(
      "border-foreground/10 size-5 shrink-0 cursor-pointer rounded-sm border transition-transform hover:scale-105",
      className,
    )}
    {...props}
  />
);

/** One picture in a grid of choices, drawn as the button's background. */
export const PictureButton = ({ className, ...props }: ButtonProps) => (
  <button
    type="button"
    className={cn(
      "bg-foreground/10 ring-foreground/10 hover:ring-foreground/50 aria-pressed:ring-foreground aspect-4/3 cursor-pointer rounded-md bg-cover bg-center ring-1 transition-shadow aria-pressed:ring-2",
      className,
    )}
    {...props}
  />
);

/** One of the nine points of an anchor grid. */
export const AnchorButton = ({ className, ...props }: ButtonProps) => (
  <button
    type="button"
    className={cn(
      "before:bg-foreground/35 enabled:hover:before:bg-foreground/75 aria-pressed:before:bg-foreground grid cursor-pointer place-items-center rounded-sm outline-offset-0 before:size-1.25 before:rounded-xs disabled:cursor-default disabled:opacity-20 aria-pressed:before:size-2",
      className,
    )}
    {...props}
  />
);

/** A round handle on an easing curve, dragged or moved with the arrow keys. */
export const CurveHandle = ({ className, ...props }: ButtonProps) => (
  <button
    type="button"
    className={cn(
      "bg-foreground absolute size-4 -translate-1/2 cursor-grab touch-none rounded-full border-3 border-transparent bg-clip-padding hover:scale-110 active:cursor-grabbing",
      className,
    )}
    {...props}
  />
);

/** A point on a drawn path: square and filled where the path passes, round and hollow where it only pulls. */
export const PathHandle = ({ anchor, className, ...props }: ButtonProps & { anchor: boolean }) => (
  <button
    type="button"
    className={cn(
      "before:border-foreground absolute grid size-4 -translate-1/2 cursor-grab touch-none place-items-center rounded-full before:size-2 before:border hover:before:scale-125 active:cursor-grabbing",
      anchor
        ? "before:bg-foreground before:rounded-xs"
        : "before:bg-background before:rounded-full",
      className,
    )}
    {...props}
  />
);

/** A colour stop on a gradient's track. */
export const StopHandle = ({ className, ...props }: ButtonProps) => (
  <button
    type="button"
    className={cn(
      "aria-pressed:ring-foreground absolute top-1/2 h-5 w-3 -translate-1/2 cursor-ew-resize touch-none rounded-sm border-2 border-white shadow-sm aria-pressed:z-10 aria-pressed:h-6 aria-pressed:w-4 aria-pressed:ring-2",
      className,
    )}
    {...props}
  />
);
