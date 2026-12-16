"use client";

import { useEffect, useEffectEvent } from "react";

const KEY_DELTA = new Map<string, 1 | -1>([
  ["j", 1],
  ["k", -1],
]);

const KEYBOARD_WIDGETS =
  'input, textarea, select, [role="combobox"], [role="listbox"], [role="menu"], [role="radio"], [role="radiogroup"], [role="slider"], [role="spinbutton"], [role="switch"], [role="textbox"]';

const handlesOwnKeys = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || target.closest(KEYBOARD_WIDGETS) !== null);

/**
 * J and K step through the workspace's components, unless a modifier is held, a widget that
 * reads keys has focus, or a dialog is open over the page.
 */
export const useWorkspaceKeys = (step: (delta: 1 | -1) => void) => {
  const onStep = useEffectEvent(step);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey || handlesOwnKeys(event.target)) {
        return;
      }

      const delta = KEY_DELTA.get(event.key);

      if (delta === undefined || document.querySelector('[role="dialog"], [role="alertdialog"]')) {
        return;
      }

      event.preventDefault();
      onStep(delta);
    };

    window.addEventListener("keydown", onKey);

    return () => {
      window.removeEventListener("keydown", onKey);
    };
  }, []);
};
