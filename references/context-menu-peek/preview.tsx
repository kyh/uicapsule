"use client";

import {
  ContextMenuPeek,
  ContextMenuPeekContact,
  ContextMenuPeekThread,
} from "./context-menu-peek";

export const controls = {
  longPressMs: {
    default: 400,
    group: "Peek",
    label: "Hold (ms)",
    max: 1200,
    min: 150,
    step: 10,
    type: "number",
  },
  lift: {
    default: 1.04,
    group: "Peek",
    label: "Lift scale",
    max: 1.12,
    min: 1,
    step: 0.01,
    type: "number",
  },
  menuBounce: {
    default: 0.3,
    group: "Peek",
    label: "Menu bounce",
    max: 0.6,
    min: 0,
    step: 0.05,
    type: "number",
  },
  menuDuration: {
    default: 0.42,
    group: "Peek",
    label: "Menu duration (s)",
    max: 1,
    min: 0.15,
    step: 0.01,
    type: "number",
  },
  blur: {
    default: 14,
    group: "Backdrop",
    label: "Backdrop blur",
    max: 24,
    min: 0,
    step: 1,
    type: "number",
  },
  dim: {
    default: 0.45,
    group: "Backdrop",
    label: "Backdrop dim",
    max: 0.75,
    min: 0,
    step: 0.05,
    type: "number",
  },
  sentColor: { default: "#4759d8", group: "Color", label: "Sent bubble", type: "color" },
  receivedColor: { default: "#e9e8e4", group: "Color", label: "Received bubble", type: "color" },
  contactName: {
    default: "Mika",
    group: "Copy",
    label: "Contact",
    placeholder: "Contact name",
    type: "text",
  },
  hint: {
    default: "Hold a message for options",
    group: "Copy",
    label: "Hint",
    placeholder: "Empty hides it",
    type: "text",
  },
} as const;

interface PreviewProps {
  blur: number;
  contactName: string;
  dim: number;
  hint: string;
  lift: number;
  longPressMs: number;
  menuBounce: number;
  menuDuration: number;
  receivedColor: string;
  sentColor: string;
}

const Preview = ({
  blur = controls.blur.default,
  contactName = controls.contactName.default,
  dim = controls.dim.default,
  hint = controls.hint.default,
  lift = controls.lift.default,
  longPressMs = controls.longPressMs.default,
  menuBounce = controls.menuBounce.default,
  menuDuration = controls.menuDuration.default,
  receivedColor = controls.receivedColor.default,
  sentColor = controls.sentColor.default,
}: Partial<PreviewProps>) => (
  <main
    className="grid h-dvh place-items-center overflow-hidden bg-[#faf9f7]"
    style={{ gridTemplateColumns: "100%" }}
  >
    <div style={{ zoom: "min(1, tan(atan2(96vw, 420px)), tan(atan2(96dvh, 540px)))" }}>
      <ContextMenuPeek
        blur={blur}
        contactName={contactName}
        dim={dim}
        hint={hint}
        lift={lift}
        longPressMs={longPressMs}
        menuBounce={menuBounce}
        menuDuration={menuDuration}
        receivedColor={receivedColor}
        sentColor={sentColor}
      >
        <ContextMenuPeekContact />
        <ContextMenuPeekThread />
      </ContextMenuPeek>
    </div>
  </main>
);

export default Preview;
