import type { ComponentProps } from "react";
import { cn } from "cn";

type ButtonProps = Omit<ComponentProps<"button">, "className" | "type">;

/** The big area a recording or screenshot is dropped on, or pressed to choose one. */
export const DropzoneButton = ({
  dragging,
  filled,
  ...props
}: ButtonProps & { dragging: boolean; filled: boolean }) => (
  <button
    type="button"
    className={cn(
      "bg-background group relative flex aspect-video w-full items-center justify-center overflow-hidden rounded-md border border-dashed transition-colors outline-none",
      "focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-3",
      dragging ? "border-primary bg-primary/5" : "hover:border-foreground/40",
      filled && "border-solid",
    )}
    {...props}
  />
);

/** Takes one attachment off; it shows when its `group/thumb` is hovered or it has focus. */
export const RemoveAttachmentButton = (props: ButtonProps) => (
  <button
    type="button"
    className="bg-background/80 text-foreground absolute top-0.5 right-0.5 rounded-full p-0.5 opacity-0 transition-opacity group-hover/thumb:opacity-100 focus-visible:opacity-100"
    {...props}
  />
);

/** The receipt's artwork, which presses to the next one. */
export const ArtButton = (props: ButtonProps) => (
  <button
    type="button"
    className="focus-visible:ring-ring/50 cursor-pointer rounded-md outline-none focus-visible:ring-3"
    {...props}
  />
);

/** Tears the receipt's stub for someone who can't drag it: hidden until it has focus. */
export const TearButton = (props: ButtonProps) => (
  <button
    type="button"
    className="focus-visible:ring-primary-foreground/60 sr-only rounded-full focus-visible:not-sr-only focus-visible:absolute focus-visible:top-2 focus-visible:right-2 focus-visible:px-2 focus-visible:py-1 focus-visible:font-mono focus-visible:text-3xs focus-visible:tracking-[0.2em] focus-visible:uppercase focus-visible:ring-2 focus-visible:outline-none"
    {...props}
  />
);
