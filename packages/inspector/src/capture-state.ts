import type { AnnotationTool } from "./annotation-layer.tsx";
import { isWhole } from "./selection.ts";
import type { Selection } from "./selection.ts";

/** The bar's tools: one picks what to capture, the rest draw on top of it. */
export type BarTool = "inspect" | AnnotationTool;

/**
 * What the inspect bar is doing: what is selected (null while picking), the tool in hand, and
 * the annotate tool to come back to when switching groups.
 */
export interface CaptureState {
  readonly lastAnnotate: AnnotationTool;
  readonly selection: Selection | null;
  readonly tool: BarTool;
}

export type CaptureEvent =
  | { readonly type: "pick"; readonly selection: Selection }
  | { readonly type: "inspect" }
  | { readonly type: "page" }
  | { readonly type: "visible" }
  | { readonly type: "tool"; readonly tool: BarTool | "last-annotate" }
  | { readonly type: "unpick" };

export const initialCapture = (selection: Selection | null) =>
  ({ lastAnnotate: "select", selection, tool: "inspect" }) satisfies CaptureState;

const withTool = (state: CaptureState, tool: BarTool) =>
  ({
    ...state,
    lastAnnotate: tool === "inspect" ? state.lastAnnotate : tool,
    tool,
  }) satisfies CaptureState;

/**
 * - `pick`: the picker selected an element or drew an area.
 * - `inspect`: the Inspect button or I. Back to picking: it leaves Visible area or Full page, keeps a pick.
 * - `visible`: the Visible area button or V selects the whole viewport.
 * - `page`: the Full page button or F selects the whole page, where the host offers it.
 * - `tool`: a tool, or the Capture (`inspect`) and Annotate (`last-annotate`) groups, 1 and 2,
 *   which only switch group and keep the selection.
 * - `unpick`: Escape with something selected drops it and goes back to picking.
 */
export const reduceCapture = (state: CaptureState, event: CaptureEvent) => {
  switch (event.type) {
    case "pick": {
      return { ...state, selection: event.selection };
    }

    case "inspect": {
      return withTool(isWhole(state.selection) ? { ...state, selection: null } : state, "inspect");
    }

    case "visible": {
      return withTool({ ...state, selection: { kind: "visible" } }, "inspect");
    }

    case "page": {
      return withTool({ ...state, selection: { kind: "page" } }, "inspect");
    }

    case "tool": {
      return withTool(state, event.tool === "last-annotate" ? state.lastAnnotate : event.tool);
    }

    case "unpick": {
      return withTool({ ...state, selection: null }, "inspect");
    }

    default: {
      return state;
    }
  }
};
