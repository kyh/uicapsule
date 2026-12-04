import {
  Fullscreen,
  MousePointer2,
  MoveUpRight,
  Pencil,
  Scan,
  Signature,
  SquareDashedMousePointer,
  Type,
} from "lucide-react";
import type { ReactNode } from "react";

import type { AnnotationTool } from "./annotation-layer.tsx";
import { toolKey } from "./bar-keys.ts";
import {
  BarDivider,
  InspectBar,
  ToolButton,
  ToolGroup,
  ToolStage,
  ToolSwitch,
} from "./inspect-bar.tsx";
import type { SwitchOption } from "./inspect-bar.tsx";

/** The bar's tools: one picks what to capture, the rest draw on top of it. */
export type BarTool = "inspect" | AnnotationTool;

/** What the bar's last button does with the selection: request it, copy a prompt for it. */
export interface BarAction {
  icon: ReactNode;
  label: string;
  onPress: () => void;
}

const ANNOTATE_TOOLS = [
  { icon: <MousePointer2 />, label: "Select", tool: "select" },
  { icon: <MoveUpRight />, label: "Arrow", tool: "arrow" },
  { icon: <Pencil />, label: "Pen", tool: "pen" },
  { icon: <Type />, label: "Text", tool: "text" },
] satisfies { icon: ReactNode; label: string; tool: AnnotationTool }[];

const GROUPS: SwitchOption<"annotate" | "capture">[] = [
  { icon: <Scan />, label: "Capture", shortcut: "1", value: "capture" },
  { icon: <Signature />, label: "Annotate", shortcut: "2", value: "annotate" },
];

/**
 * The inspect bar: a switch between the capture and annotate tools, that group's tools, then the
 * host's action (Enter). There is no close button: Escape steps back, then closes.
 */
export const CaptureBar = ({
  action,
  onGroup,
  onInspect,
  onTool,
  onVisible,
  tool,
  visible,
}: {
  action: BarAction;
  onGroup: (group: "annotate" | "capture") => void;
  /** The Inspect button: back to picking, leaving Visible area if it is selected. */
  onInspect: () => void;
  onTool: (tool: BarTool) => void;
  onVisible: () => void;
  tool: BarTool;
  visible: boolean;
}) => {
  const capturing = tool === "inspect";

  return (
    <InspectBar label="UICapsule">
      <ToolSwitch
        label="Tool group"
        options={GROUPS}
        value={capturing ? "capture" : "annotate"}
        onChange={onGroup}
      />
      <BarDivider />
      <ToolStage
        open={capturing ? "capture" : "annotate"}
        panels={[
          {
            content: (
              <ToolGroup label="Capture">
                <ToolButton
                  icon={<SquareDashedMousePointer />}
                  label="Inspect"
                  pressed={capturing && !visible}
                  shortcut="I"
                  onPress={onInspect}
                />
                <ToolButton
                  icon={<Fullscreen />}
                  label="Visible area"
                  pressed={capturing && visible}
                  shortcut="V"
                  onPress={onVisible}
                />
              </ToolGroup>
            ),
            value: "capture",
          },
          {
            content: (
              <ToolGroup label="Annotate">
                {ANNOTATE_TOOLS.map((entry) => (
                  <ToolButton
                    key={entry.tool}
                    icon={entry.icon}
                    label={entry.label}
                    pressed={tool === entry.tool}
                    shortcut={toolKey(entry.tool)}
                    onPress={() => {
                      onTool(entry.tool);
                    }}
                  />
                ))}
              </ToolGroup>
            ),
            value: "annotate",
          },
        ]}
      />
      <BarDivider />
      <ToolGroup label={action.label}>
        <ToolButton
          icon={action.icon}
          label={action.label}
          shortcut="↵"
          onPress={() => {
            action.onPress();
          }}
        />
      </ToolGroup>
    </InspectBar>
  );
};
