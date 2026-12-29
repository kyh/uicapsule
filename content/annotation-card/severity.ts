export type AnnotationKind = "bug" | "warning" | "idea";

export type AnnotationSeverity = AnnotationKind | "resolved";

export interface SeverityLight {
  label: string;
  light: string;
  glow: string;
  tint: string;
}

export const SEVERITY = {
  bug: {
    glow: "rgba(225, 29, 72, 0.34)",
    label: "Bug",
    light: "linear-gradient(90deg, #9f1239 0%, #e11d48 50%, #fba1b7 100%)",
    tint: "#fb7190",
  },
  idea: {
    glow: "rgba(59, 130, 246, 0.34)",
    label: "Idea",
    light: "linear-gradient(90deg, #7c3aed 0%, #3b82f6 50%, #67e8f9 100%)",
    tint: "#7fb2ff",
  },
  resolved: {
    glow: "rgba(16, 185, 129, 0.34)",
    label: "Resolved",
    light: "linear-gradient(90deg, #047857 0%, #10b981 50%, #a7f3d0 100%)",
    tint: "#5ee9b5",
  },
  warning: {
    glow: "rgba(245, 158, 11, 0.32)",
    label: "Warning",
    light: "linear-gradient(90deg, #b45309 0%, #f59e0b 50%, #fde68a 100%)",
    tint: "#fbbf4d",
  },
} as const satisfies Record<AnnotationSeverity, SeverityLight>;

export const KINDS = ["bug", "warning", "idea"] as const satisfies readonly AnnotationKind[];
