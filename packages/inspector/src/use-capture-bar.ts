import { useEffect, useEffectEvent, useReducer } from "react";

import { barCommand } from "./bar-keys.ts";
import type { BarCommand } from "./bar-keys.ts";
import { initialCapture, reduceCapture } from "./capture-state.ts";
import type { BarTool } from "./capture-state.ts";
import type { Selection } from "./selection.ts";
import type { AnnotationsState } from "./use-annotations.ts";
import { isTyping } from "./use-annotations.ts";

interface CaptureBarOptions {
  /** The annotations drawn over the page: Escape deselects one before anything else. */
  annotations: AnnotationsState;
  /** What starts selected, read once on mount; none starts picking. */
  initialSelection?: () => Selection | null;
  /** Whether the bar's keys are live. */
  keys: boolean;
  /** Whether the host can capture the whole page: shows Full page and lets F select it. */
  fullPage?: boolean;
  /** Key events to leave alone, such as typing in a field. Defaults to any text field. */
  ignoreKey?: (event: KeyboardEvent) => boolean;
  /** Escape with nothing selected. */
  onClose: () => void;
  /** Enter: submit what is selected (null when nothing is, which hosts read as the visible area). */
  onSubmit: (selection: Selection | null) => void;
}

/**
 * The inspect bar's state and keys, shared by every host: what is selected, the tool in hand,
 * `picker` to spread on `ElementPicker` and `bar` on `CaptureBar` (all but its `action`). Escape steps back (deselect an annotation,
 * then drop the selection, then close) and Enter submits.
 */
export const useCaptureBar = ({
  annotations,
  fullPage = false,
  ignoreKey = isTyping,
  initialSelection,
  keys,
  onClose,
  onSubmit,
}: CaptureBarOptions) => {
  const [state, dispatch] = useReducer(reduceCapture, initialSelection, (initial) =>
    initialCapture(initial?.() ?? null),
  );

  const run = (command: BarCommand) => {
    switch (command.kind) {
      case "back": {
        if (annotations.selectedId !== null) {
          annotations.setSelectedId(null);
        } else if (state.selection === null) {
          onClose();
        } else {
          dispatch({ type: "unpick" });
        }

        break;
      }

      case "submit": {
        onSubmit(state.selection);
        break;
      }

      case "inspect":
      case "visible": {
        dispatch({ type: command.kind });
        break;
      }

      case "page": {
        if (fullPage) {
          dispatch({ type: "page" });
        }

        break;
      }

      case "tool": {
        dispatch({ tool: command.tool, type: "tool" });
        break;
      }

      default: {
        break;
      }
    }
  };

  const onKey = useEffectEvent((event: KeyboardEvent) => {
    const command = keys && !ignoreKey(event) ? barCommand(event) : null;

    if (command) {
      event.preventDefault();
      event.stopPropagation();
      run(command);
    }
  });

  useEffect(() => {
    const listener = (event: KeyboardEvent) => {
      onKey(event);
    };

    window.addEventListener("keydown", listener, { capture: true });

    return () => {
      window.removeEventListener("keydown", listener, { capture: true });
    };
  }, []);

  return {
    bar: {
      onGroup: (group: "annotate" | "capture") => {
        dispatch({ tool: group === "capture" ? "inspect" : "last-annotate", type: "tool" });
      },
      onInspect: () => {
        dispatch({ type: "inspect" });
      },
      onTool: (tool: BarTool) => {
        dispatch({ tool, type: "tool" });
      },
      onPage: fullPage
        ? () => {
            dispatch({ type: "page" });
          }
        : undefined,
      onVisible: () => {
        dispatch({ type: "visible" });
      },
      page: state.selection?.kind === "page",
      tool: state.tool,
      visible: state.selection?.kind === "visible",
    },
    picker: {
      onSelect: (selection: Selection) => {
        dispatch({ selection, type: "pick" });
      },
      selection: state.selection,
    },
    selection: state.selection,
    tool: state.tool,
  };
};
