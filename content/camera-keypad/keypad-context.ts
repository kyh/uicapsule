import { createContext, use } from "react";

import type { KeyId, LivePose, Pose } from "./pose";
import type { SceneLayer } from "./scene";

export interface Shot {
  id: number;
  pose: LivePose;
}

export interface KeypadContextValue {
  /** Runs a one-shot key: recenter, save or snapshot. */
  activate: (key: KeyId) => void;
  aperture: number;
  held: readonly KeyId[];
  /** Moves an axis by one tap, for assistive tech that clicks without a pointer. */
  nudge: (key: KeyId) => void;
  pose: LivePose;
  press: (key: KeyId) => void;
  release: (key: KeyId) => void;
  reduceMotion: boolean;
  saved: Pose | null;
  /** Counts saves, so the save key can confirm each one. */
  saveCount: number;
  scene: readonly SceneLayer[];
  sceneLabel: string;
  shot: Shot | null;
  travel: number;
}

export const KeypadContext = createContext<KeypadContextValue | null>(null);

export const useKeypad = () => {
  const context = use(KeypadContext);

  if (!context) {
    throw new Error("CameraKeypad parts must be rendered inside <CameraKeypad>");
  }

  return context;
};
