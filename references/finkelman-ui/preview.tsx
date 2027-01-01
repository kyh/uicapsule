"use client";

import { FINKELMAN_SETS } from "./finkelman-sets";
import { FinkelmanUi } from "./finkelman-ui";

export const controls = {
  set: {
    default: "overkill-ui",
    label: "Set",
    options: FINKELMAN_SETS.map(({ id, name }) => ({ label: name, value: id })),
    type: "select",
  },
  sound: { default: true, label: "Sound", type: "boolean" },
} as const;

interface PreviewProps {
  set: (typeof FINKELMAN_SETS)[number]["id"];
  sound: boolean;
}

const Preview = ({
  set = controls.set.default,
  sound = controls.sound.default,
}: Partial<PreviewProps>) => <FinkelmanUi className="min-h-dvh" set={set} sound={sound} />;

export default Preview;
