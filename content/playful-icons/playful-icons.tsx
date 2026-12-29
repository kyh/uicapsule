"use client";

import type { ComponentProps, ComponentType, CSSProperties, RefObject } from "react";
import { useEffect, useReducer, useRef, useState } from "react";
import { Button } from "@base-ui/react/button";
import { Toggle } from "@base-ui/react/toggle";
import { cn } from "cn";
import { motion, useReducedMotion } from "motion/react";

import {
  BagDrawing,
  BurgerDrawing,
  FaceDrawing,
  HeartDrawing,
  PencilDrawing,
  SearchDrawing,
  StarDrawing,
  SunDrawing,
} from "./drawings";
import type { Act, IconPhysicsProps } from "./performance";
import { IconPhysics, useAct, usePose } from "./performance";

export { IconPhysics } from "./performance";

export type { IconPhysicsProps } from "./performance";

type Drawing = ComponentType<{ act: Act }>;

interface IconOwnProps {
  /** Accessible name. */
  label?: string;
  /** Side of the drawing. A number is pixels. */
  size?: number | string;
  /** Pen width on the 20 by 20 grid. */
  strokeWidth?: number;
  /** Plays the icon once each time it goes up. */
  cue?: number;
  /** Milliseconds to wait before answering `cue`. */
  cueDelay?: number;
  /** Called as the icon answers `cue`. */
  onCue?: () => void;
  className?: string;
  style?: CSSProperties;
}

const ICON_BUTTON =
  "relative inline-grid shrink-0 cursor-pointer touch-manipulation place-items-center rounded-[22%] text-inherit outline-0 outline-offset-[0.5em] outline-current select-none [-webkit-tap-highlight-color:transparent] focus-visible:outline-2 disabled:pointer-events-none disabled:opacity-40";

const Figure = ({
  act,
  draw: Draw,
  strokeWidth,
}: {
  act: Act;
  draw: Drawing;
  strokeWidth: number;
}) => {
  const scale = usePose(act.isAwake ? 1.1 : 1);

  return (
    <motion.svg
      aria-hidden
      viewBox="0 0 20 20"
      className="pointer-events-none size-full overflow-visible"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={strokeWidth}
      style={{ scale }}
    >
      <Draw act={act} />
    </motion.svg>
  );
};

const useIcon = ({ cue = 0, cueDelay = 0, onCue, size = 64, style }: IconOwnProps) => {
  const ref = useRef<HTMLButtonElement>(null);
  const act = useAct(ref, { cue, cueDelay, onCue });

  return { act, ref, style: { height: size, width: size, ...style } };
};

export type IconButtonProps = IconOwnProps & Omit<Button.Props, keyof IconOwnProps | "ref">;

const IconButton = ({
  className,
  cue,
  cueDelay,
  draw,
  label,
  onCue,
  size,
  strokeWidth = 1.5,
  style,
  ...props
}: IconButtonProps & { draw: Drawing }) => {
  const icon = useIcon({ cue, cueDelay, onCue, size, style });

  return (
    <Button
      data-slot="playful-icon"
      aria-label={label}
      className={cn(ICON_BUTTON, className)}
      style={icon.style}
      {...props}
      ref={icon.ref}
    >
      <Figure act={{ ...icon.act, isOn: false }} draw={draw} strokeWidth={strokeWidth} />
    </Button>
  );
};

export type IconToggleProps = IconOwnProps & Omit<Toggle.Props, keyof IconOwnProps | "ref">;

const IconToggle = ({
  className,
  cue,
  cueDelay,
  defaultPressed = false,
  draw,
  label,
  onCue,
  onPressedChange,
  pressed,
  size,
  strokeWidth = 1.5,
  style,
  ...props
}: IconToggleProps & { draw: Drawing }) => {
  const icon = useIcon({ cue, cueDelay, onCue, size, style });
  const [isOn, setIsOn] = useState(defaultPressed);
  const current = pressed ?? isOn;

  return (
    <Toggle
      data-slot="playful-icon"
      aria-label={label}
      className={cn(ICON_BUTTON, className)}
      style={icon.style}
      {...props}
      ref={icon.ref}
      pressed={current}
      onPressedChange={(next, details) => {
        onPressedChange?.(next, details);

        if (!details.isCanceled) {
          setIsOn(next);
        }
      }}
    >
      <Figure act={{ ...icon.act, isOn: current }} draw={draw} strokeWidth={strokeWidth} />
    </Toggle>
  );
};

export const BagIcon = (props: IconButtonProps) => (
  <IconButton label="Bag" {...props} draw={BagDrawing} />
);

export const BurgerIcon = (props: IconButtonProps) => (
  <IconButton label="Menu" {...props} draw={BurgerDrawing} />
);

export const FaceIcon = (props: IconButtonProps) => (
  <IconButton label="Profile" {...props} draw={FaceDrawing} />
);

export const SearchIcon = (props: IconButtonProps) => (
  <IconButton label="Search" {...props} draw={SearchDrawing} />
);

export const HeartIcon = (props: IconToggleProps) => (
  <IconToggle label="Like" {...props} draw={HeartDrawing} />
);

export const SunIcon = (props: IconToggleProps) => (
  <IconToggle label="Night mode" {...props} draw={SunDrawing} />
);

export const StarIcon = (props: IconToggleProps) => (
  <IconToggle label="Favorite" {...props} draw={StarDrawing} />
);

export const PencilIcon = (props: IconButtonProps) => (
  <IconButton label="Edit" {...props} draw={PencilDrawing} />
);

const BUTTONS = {
  bag: BagIcon,
  burger: BurgerIcon,
  face: FaceIcon,
  pencil: PencilIcon,
  search: SearchIcon,
} as const;

const TOGGLES = { heart: HeartIcon, star: StarIcon, sun: SunIcon } as const;

export type PlayfulToggleName = keyof typeof TOGGLES;

export type PlayfulIconName = keyof typeof BUTTONS | PlayfulToggleName;

const isToggle = (name: PlayfulIconName) => name === "heart" || name === "star" || name === "sun";

export const PLAYFUL_ICONS = [
  "bag",
  "burger",
  "face",
  "search",
  "heart",
  "sun",
  "star",
  "pencil",
] as const satisfies readonly PlayfulIconName[];

const NONE: readonly PlayfulToggleName[] = [];
const FIRST_WAVE_MS = 900;
const RESUME_MS = 2600;

const useWave = (root: RefObject<HTMLElement | null>, every: number) => {
  const isStill = useReducedMotion() ?? false;
  const [wave, showNext] = useReducer((count: number) => count + 1, 0);

  useEffect(() => {
    const element = root.current;
    const listeners = new AbortController();
    const options = { passive: true, signal: listeners.signal };
    let timer = 0;

    const schedule = (ms: number) => {
      window.clearTimeout(timer);

      if (every > 0 && !isStill) {
        timer = window.setTimeout(() => {
          if (!document.hidden) {
            showNext();
          }

          schedule(every * 1000);
        }, ms);
      }
    };

    const yieldToPerson = () => {
      schedule(RESUME_MS + every * 1000);
    };

    for (const type of ["pointermove", "pointerdown", "keydown", "focusin"]) {
      element?.addEventListener(type, yieldToPerson, options);
    }

    schedule(FIRST_WAVE_MS);

    return () => {
      listeners.abort();
      window.clearTimeout(timer);
    };
  }, [every, isStill, root]);

  return wave;
};

export interface PlayfulIconsProps extends IconPhysicsProps {
  /** Which icons, in order. */
  icons?: readonly PlayfulIconName[];
  /** Set under the grid in a typewriter face. */
  caption?: string;
  /** Side of each drawing. A number is pixels. */
  size?: number | string;
  /** Space between drawings. A number is pixels. */
  gap?: number | string;
  /** Pen width on the 20 by 20 grid. */
  strokeWidth?: number;
  /** Seconds between waves while nobody is using the set. 0 turns them off. */
  waveEvery?: number;
  /** Milliseconds between one icon and the next in a wave. */
  waveStagger?: number;
  /** The toggles that are on. Leave it out to let the set keep track. */
  pressed?: readonly PlayfulToggleName[];
  /** The toggles that start on. */
  defaultPressed?: readonly PlayfulToggleName[];
  /** Called with every toggle that is now on. */
  onPressedChange?: (pressed: PlayfulToggleName[]) => void;
  /** Called as a wave reaches each icon. */
  onWave?: (icon: PlayfulIconName) => void;
  /** Called with an icon's name when it is pressed. */
  onIconPress?: (icon: PlayfulIconName) => void;
}

export const PlayfulIcons = ({
  icons = PLAYFUL_ICONS,
  caption = "wobble_icons_v1 // 20x20 // 1.5px stroke",
  size = 64,
  gap = 48,
  strokeWidth = 1.5,
  waveEvery = 3.4,
  waveStagger = 110,
  bounce,
  energy,
  speed,
  pressed,
  defaultPressed = NONE,
  onPressedChange,
  onWave,
  onIconPress,
  className,
  ...props
}: PlayfulIconsProps &
  Omit<ComponentProps<"div">, keyof PlayfulIconsProps | "ref" | "children">) => {
  const root = useRef<HTMLDivElement>(null);
  const wave = useWave(root, waveEvery);
  const [ownPressed, setOwnPressed] = useState(defaultPressed);
  const current = pressed ?? ownPressed;

  const setPressed = (name: PlayfulToggleName, isOn: boolean) => {
    const next = [...current.filter((other) => other !== name), ...(isOn ? [name] : [])];
    setOwnPressed(next);
    onPressedChange?.(next);
  };

  return (
    <IconPhysics bounce={bounce} energy={energy} speed={speed}>
      <div
        data-slot="playful-icons"
        className={cn("flex flex-col items-center text-[#1a1818]", className)}
        {...props}
        ref={root}
      >
        <ul className="grid grid-cols-2 sm:grid-cols-4" style={{ gap }}>
          {icons.map((name, index) => {
            const shared = {
              cue: wave,
              cueDelay: index * waveStagger,
              onClick: () => onIconPress?.(name),
              onCue: () => onWave?.(name),
              size,
              strokeWidth,
            };

            if (isToggle(name)) {
              const Icon = TOGGLES[name];

              return (
                <li key={name} className="flex">
                  <Icon
                    {...shared}
                    pressed={current.includes(name)}
                    onPressedChange={(isOn) => {
                      setPressed(name, isOn);
                    }}
                  />
                </li>
              );
            }

            const Icon = BUTTONS[name];

            return (
              <li key={name} className="flex">
                <Icon {...shared} />
              </li>
            );
          })}
        </ul>
        {caption !== "" && (
          <p
            data-slot="playful-icons-caption"
            className="mt-[5.5em] text-center font-mono tracking-[0.04em] text-balance opacity-70"
          >
            {caption}
          </p>
        )}
      </div>
    </IconPhysics>
  );
};
