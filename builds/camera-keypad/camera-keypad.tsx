"use client";

import type { ComponentProps } from "react";
import { cn } from "cn";

import { COAST_SCENE } from "./coast-scene";
import { KeypadContext } from "./keypad-context";
import { CameraKeypadPanel } from "./keypad-panel";
import type { Pose } from "./pose";
import type { SceneLayer } from "./scene";
import { useCameraHead } from "./use-camera-head";
import { CameraKeypadViewfinder } from "./viewfinder";

export interface CameraKeypadProps {
  /** Colour of the snapshot key. */
  actionColor?: string;
  /** Blur, in px, a layer at the far end of the focus range picks up. */
  aperture?: number;
  /** Plays the pad by itself until someone touches it. */
  autoPlay?: boolean;
  /** Steer with the arrow keys from anywhere on the page, not only while the pad has focus. */
  globalKeys?: boolean;
  /** Seconds without input before autoplay picks up again. */
  idleDelay?: number;
  keyColor?: string;
  /** Corner radius of the outer keys, in px. */
  keyRadius?: number;
  onPoseChange?: (pose: Pose) => void;
  onSnapshot?: (pose: Pose) => void;
  padColor?: string;
  /** Milliseconds a key is held before it repeats. */
  repeatDelay?: number;
  /** What the camera is looking at, back to front. */
  scene?: readonly SceneLayer[];
  sceneLabel?: string;
  /** Seconds the head takes to settle where the keys sent it. */
  smoothing?: number;
  /** Multiplier on how fast a held key drives the head. */
  speed?: number;
  /** How far a key sinks, in px. */
  travel?: number;
}

type CameraKeypadRootProps = CameraKeypadProps &
  Omit<ComponentProps<"div">, keyof CameraKeypadProps>;

export const CameraKeypad = ({
  actionColor = "#111111",
  aperture = 22,
  autoPlay = false,
  children,
  className,
  globalKeys = false,
  idleDelay = 4,
  keyColor = "#f5f5f5",
  keyRadius = 10,
  onPoseChange,
  onSnapshot,
  padColor = "#fcfcfc",
  repeatDelay = 260,
  scene = COAST_SCENE,
  sceneLabel = "Viewfinder: a lighthouse on a headland behind out-of-focus poppies",
  smoothing = 0.34,
  speed = 1,
  style,
  travel = 3,
  ...props
}: CameraKeypadRootProps) => {
  const { message, rootHandlers, ...head } = useCameraHead({
    autoPlay,
    globalKeys,
    idleDelay,
    onPoseChange,
    onSnapshot,
    repeatDelay,
    smoothing,
    speed,
  });

  const variables: Record<`--${string}`, string> = {
    "--action-color": actionColor,
    "--key-color": keyColor,
    "--key-radius": `${String(keyRadius)}px`,
    "--pad-color": padColor,
  };

  return (
    <KeypadContext value={{ ...head, aperture, scene, sceneLabel, travel }}>
      <div
        data-slot="camera-keypad"
        className={cn(
          "flex w-fit flex-col gap-3 font-[Inter,ui-sans-serif,system-ui,sans-serif] antialiased [--key-ink:oklch(from_var(--key-color)_clamp(0,(0.6-l)*1000,1)_0_0)] [--pad-ink:oklch(from_var(--pad-color)_clamp(0,(0.6-l)*1000,1)_0_0)] [--pad-muted:color-mix(in_oklab,var(--pad-ink)_58%,var(--pad-color))] sm:flex-row sm:gap-4",
          className,
        )}
        {...props}
        style={{ ...variables, ...style }}
        {...rootHandlers}
      >
        {children ?? (
          <>
            <CameraKeypadViewfinder className="sm:w-120" />
            <CameraKeypadPanel />
          </>
        )}
        <output className="sr-only">{message}</output>
      </div>
    </KeypadContext>
  );
};
