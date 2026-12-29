import { createContext, use } from "react";
import type { Dispatch } from "react";

import type { PlannerAction, PlannerState } from "./planner-state";

export interface PlannerContextValue {
  dispatch: Dispatch<PlannerAction>;
  /** Minutes after midnight the "now" rule sits at. */
  now: number;
  onOpen: (key: string) => void;
  /** Layout pixels to screen pixels. */
  scale: number;
  /** One page at a time, rings on the left. */
  single: boolean;
  state: PlannerState;
  today: string;
}

export const PlannerContext = createContext<PlannerContextValue | null>(null);

export const usePlanner = () => {
  const context = use(PlannerContext);

  if (!context) {
    throw new Error("Planner pages must be used within RingPlanner.");
  }

  return context;
};

export const focusField = (node: HTMLElement | null) => {
  node?.focus();

  if (node instanceof HTMLTextAreaElement) {
    node.setSelectionRange(node.value.length, node.value.length);
  }
};
