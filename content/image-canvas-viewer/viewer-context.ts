import { createContext, use } from "react";
import type { MotionValue } from "motion/react";

export type CanvasPattern = "dots" | "grid" | "none";

interface ViewerContextValue {
  atMax: boolean;
  atMin: boolean;
  fit: () => void;
  log: MotionValue<number>;
  reset: () => void;
  /** The zoom as last settled, for labels read aloud. */
  settledZoom: string;
  zoomIn: () => void;
  zoomOut: () => void;
}

export const ViewerContext = createContext<ViewerContextValue | null>(null);

export const useViewer = () => {
  const context = use(ViewerContext);

  if (!context) {
    throw new Error("ImageCanvasToolbar must be rendered inside <ImageCanvasViewer>");
  }

  return context;
};
