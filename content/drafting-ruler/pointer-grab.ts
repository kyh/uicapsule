import type { PointerEvent } from "react";

/** Takes the pointer for a drag, or says no to a second finger or another button. */
export const grabPointer = (event: PointerEvent<HTMLElement>) => {
  if (!event.isPrimary || event.button !== 0) {
    return false;
  }

  event.currentTarget.setPointerCapture(event.pointerId);

  return true;
};

export const holdsPointer = (event: PointerEvent<HTMLElement>) =>
  event.currentTarget.hasPointerCapture(event.pointerId);

export const RING =
  "outline-0 outline-offset-2 outline-sky-600 has-focus-visible:outline-2 focus-visible:outline-2";
