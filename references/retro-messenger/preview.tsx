"use client";

import { useMemo } from "react";

import { DEFAULT_CONTACTS } from "./default-contacts";
import { RetroMessenger } from "./retro-messenger";

export const controls = {
  theme: {
    default: "blue",
    group: "Look",
    label: "Color scheme",
    options: [
      { label: "Blue", value: "blue" },
      { label: "Olive", value: "olive" },
      { label: "Silver", value: "silver" },
      { label: "Rose", value: "rose" },
    ],
    type: "select",
  },
  desktopColor: { default: "#008080", group: "Look", label: "Desktop", type: "color" },
  size: {
    default: 1.2,
    group: "Look",
    label: "Size",
    max: 1.35,
    min: 0.8,
    step: 0.05,
    type: "number",
  },
  showPictures: { default: true, group: "Look", label: "Display pictures", type: "boolean" },
  screenName: { default: "Sk8rKid_89", group: "People", label: "Screen name", type: "text" },
  personalNote: {
    default: "<3 pop punk <3",
    group: "People",
    label: "Personal note",
    type: "text",
  },
  contactName: { default: "xX_DarkAngel_Xx", group: "People", label: "Contact", type: "text" },
  contactColor: { default: "#800080", group: "People", label: "Contact's text", type: "color" },
  nudgeStrength: {
    default: 9,
    group: "Nudge",
    label: "Strength",
    max: 24,
    min: 2,
    step: 1,
    type: "number",
  },
  nudgeDuration: {
    default: 0.8,
    group: "Nudge",
    label: "Duration (s)",
    max: 2,
    min: 0.3,
    step: 0.1,
    type: "number",
  },
  autoPlay: { default: true, group: "Demo", label: "Chat by itself", type: "boolean" },
  typingSpeed: {
    default: 0.05,
    group: "Demo",
    label: "Keystroke (s)",
    max: 0.2,
    min: 0.02,
    step: 0.01,
    type: "number",
  },
  replyDelay: {
    default: 1.6,
    group: "Demo",
    label: "Contact types for (s)",
    max: 5,
    min: 0.4,
    step: 0.2,
    type: "number",
  },
} as const;

interface PreviewProps {
  autoPlay: boolean;
  contactColor: string;
  contactName: string;
  desktopColor: string;
  nudgeDuration: number;
  nudgeStrength: number;
  personalNote: string;
  replyDelay: number;
  screenName: string;
  showPictures: boolean;
  size: number;
  theme: (typeof controls.theme.options)[number]["value"];
  typingSpeed: number;
}

const Preview = ({
  autoPlay = controls.autoPlay.default,
  contactColor = controls.contactColor.default,
  contactName = controls.contactName.default,
  desktopColor = controls.desktopColor.default,
  nudgeDuration = controls.nudgeDuration.default,
  nudgeStrength = controls.nudgeStrength.default,
  personalNote = controls.personalNote.default,
  replyDelay = controls.replyDelay.default,
  screenName = controls.screenName.default,
  showPictures = controls.showPictures.default,
  size = controls.size.default,
  theme = controls.theme.default,
  typingSpeed = controls.typingSpeed.default,
}: Partial<PreviewProps>) => {
  const contacts = useMemo(
    () =>
      DEFAULT_CONTACTS.map((contact, index) =>
        index === 0 ? { ...contact, color: contactColor, name: contactName } : contact,
      ),
    [contactColor, contactName],
  );

  return (
    <main className="flex h-dvh items-center justify-center overflow-hidden">
      <RetroMessenger
        autoPlay={autoPlay}
        contacts={contacts}
        nudgeDuration={nudgeDuration}
        nudgeStrength={nudgeStrength}
        personalNote={personalNote}
        replyDelay={replyDelay}
        screenName={screenName}
        showPictures={showPictures}
        size={size}
        style={{ backgroundColor: desktopColor }}
        theme={theme}
        typingSpeed={typingSpeed}
      />
    </main>
  );
};

export default Preview;
