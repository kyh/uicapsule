"use client";

import { useCallback, useMemo, createContext, use, useState } from "react";
import type { ComponentProps } from "react";
import { Toggle } from "@base-ui/react/toggle";
import { ToggleGroup } from "@base-ui/react/toggle-group";
import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { cn } from "cn";
import { Wifi, Moon, Bluetooth, Plane, Music2, MessageCircle, Check } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";

export interface Wallpaper {
  id: string;
  name: string;
  hue: number;
  hueB: number;
}

export const WALLPAPERS: Wallpaper[] = [
  { hue: 200, hueB: 160, id: "lagoon", name: "Lagoon" },
  { hue: 20, hueB: 350, id: "clay", name: "Clay" },
  { hue: 130, hueB: 80, id: "moss", name: "Moss" },
  { hue: 285, hueB: 320, id: "orchid", name: "Orchid" },
];

const tone = (hue: number, saturation: number, lightness: number, chroma: number) =>
  `hsl(${hue} ${Math.min(100, saturation * chroma)}% ${lightness}%)`;

const Bloom = ({ seed, chroma }: { seed: Wallpaper; chroma: number }) => {
  const petals = 5 + Math.round(seed.hue / 55);

  return (
    <svg
      aria-hidden
      viewBox="0 0 200 200"
      className="size-full"
      style={{ background: tone(seed.hue, 55, 82, chroma) }}
    >
      <circle cx="130" cy="130" r="103" fill={tone(seed.hueB, 60, 67, chroma)} />
      <g transform="translate(88 94)">
        {Array.from({ length: petals }, (_, n) => (360 * n) / petals).map((angle) => (
          <ellipse
            key={angle}
            transform={`rotate(${angle + seed.hue})`}
            cy="-52"
            rx="31"
            ry="62"
            fill={tone(seed.hue, 62, 31, chroma)}
          />
        ))}
        <circle r="34" fill={tone(seed.hueB, 90, 84, chroma)} />
        <circle r="17" fill={tone(seed.hue, 60, 16, chroma)} />
      </g>
    </svg>
  );
};

const tiles = [Wifi, Bluetooth, Moon, Plane];
const FALLBACK_WALLPAPER: Wallpaper = { hue: 200, hueB: 160, id: "", name: "" };

interface MaterialYouThemingProps {
  /** Multiplier on every tone's saturation; 1 is the stock palette. */
  chroma?: number;
  date?: string;
  /** Seconds the re-theme crossfade takes. */
  duration?: number;
  hint?: string;
  messageFrom?: string;
  messageText?: string;
  time?: string;
  trackArtist?: string;
  trackTitle?: string;
  /** Seed hues offered in the picker; the first starts active. */
  wallpapers?: Wallpaper[];
}

const MaterialYouThemingContext = createContext<
  | (Pick<
      Required<MaterialYouThemingProps>,
      | "chroma"
      | "date"
      | "duration"
      | "hint"
      | "messageFrom"
      | "messageText"
      | "time"
      | "trackArtist"
      | "trackTitle"
      | "wallpapers"
    > & {
      active: Wallpaper;
      color: (light: number) => string;
      enabled: boolean[];
      ink: string;
      reduce: boolean;
      setActiveId: (id: string) => void;
      setEnabled: (values: boolean[]) => void;
      transition: string;
    })
  | null
>(null);

const useMaterialYouTheming = () => {
  const context = use(MaterialYouThemingContext);

  if (!context) {
    throw new Error("MaterialYouTheming parts must be used within MaterialYouTheming.");
  }

  return context;
};

export const MaterialYouTheming = ({
  children,
  style,
  chroma = 1,
  date = "Mon, Jul 7",
  duration = 0.7,
  hint = "Choose a wallpaper",
  messageFrom = "Mia",
  messageText = "Meet at the greenhouse?",
  time = "9:41",
  trackArtist = "Solenne",
  trackTitle = "In Bloom",
  wallpapers = WALLPAPERS,
  className,
  ...props
}: MaterialYouThemingProps & Omit<ComponentProps<"div">, keyof MaterialYouThemingProps>) => {
  const [activeId, setActiveId] = useState(wallpapers[0]?.id ?? "");

  const active =
    wallpapers.find((wallpaper) => wallpaper.id === activeId) ??
    wallpapers[0] ??
    FALLBACK_WALLPAPER;

  const reduce = useReducedMotion() ?? false;
  const [enabled, setEnabled] = useState([true, true, false, false]);

  const color = useCallback(
    (light: number) => tone(active.hue, 56, light, chroma),
    [active.hue, chroma],
  );

  const transition = reduce ? "none" : `background-color ${duration}s, color ${duration}s`;
  const ink = color(16);

  const context = useMemo(
    () => ({
      active,
      chroma,
      color,
      date,
      duration,
      enabled,
      hint,
      ink,
      messageFrom,
      messageText,
      reduce,
      setActiveId,
      setEnabled,
      time,
      trackArtist,
      trackTitle,
      transition,
      wallpapers,
    }),
    [
      active,
      chroma,
      color,
      date,
      duration,
      enabled,
      hint,
      ink,
      messageFrom,
      messageText,
      reduce,
      setActiveId,
      setEnabled,
      time,
      trackArtist,
      trackTitle,
      transition,
      wallpapers,
    ],
  );

  return (
    <div
      {...props}
      data-slot="material-you-theming"
      className={cn("w-[400px] rounded-[48px] p-4", className)}
      style={{ color: ink, backgroundColor: color(94), transition, ...style }}
    >
      <MaterialYouThemingContext value={context}>
        {children ?? (
          <>
            <MaterialYouThemingSettings />
            <MaterialYouThemingTrack />
            <MaterialYouThemingMessage />
            <MaterialYouThemingWallpapers />
          </>
        )}
      </MaterialYouThemingContext>
    </div>
  );
};

export const MaterialYouThemingSettings = ({
  className,
  children,
  ...props
}: ComponentProps<"div">) => {
  const {
    active,
    reduce,
    duration,
    chroma,
    color,
    transition,
    time,
    date,
    enabled,
    setEnabled,
    ink,
  } = useMaterialYouTheming();

  return (
    <div
      {...props}
      data-slot="material-you-theming-settings"
      className={cn("grid grid-cols-2 gap-2", className)}
    >
      {children ?? (
        <>
          <div className="relative overflow-hidden rounded-[38px]">
            <motion.div
              key={active.id}
              initial={reduce ? false : { scale: 1.28, rotate: -18 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ duration }}
            >
              <Bloom seed={active} chroma={chroma} />
            </motion.div>
          </div>
          <div
            className="flex flex-col items-center justify-center rounded-full"
            style={{ backgroundColor: color(83), transition }}
          >
            <span className="text-[60px] leading-tight tracking-[-.08em]">{time}</span>
            {date}
          </div>
          {tiles.map((Icon, n) => (
            <ButtonPrimitive
              data-slot="material-you-theming-setting"
              key={Icon.displayName}
              type="button"
              aria-label={["Wi-Fi", "Bluetooth", "Bedtime", "Airplane mode"][n]}
              aria-pressed={enabled[n]}
              onClick={() => {
                setEnabled(enabled.map((on, index) => (index === n ? !on : on)));
              }}
              className="grid h-14 place-items-center rounded-2xl aria-pressed:rounded-full"
              style={{
                backgroundColor: enabled[n] === true ? color(30) : color(87),
                color: enabled[n] === true ? color(97) : ink,
                transition,
              }}
            >
              <Icon />
            </ButtonPrimitive>
          ))}
        </>
      )}
    </div>
  );
};

export const MaterialYouThemingTrack = ({
  className,
  children,
  style,
  ...props
}: ComponentProps<"div">) => {
  const { active, chroma, transition, trackTitle, trackArtist } = useMaterialYouTheming();

  return (
    <div
      {...props}
      data-slot="material-you-theming-track"
      className={cn("mt-2 flex gap-3 rounded-[30px] p-4 text-sm", className)}
      style={{ backgroundColor: tone(active.hueB, 55, 83, chroma), transition, ...style }}
    >
      {children ?? (
        <>
          <Music2 />
          <strong className="flex-1 truncate">{trackTitle}</strong>
          {trackArtist}
        </>
      )}
    </div>
  );
};

export const MaterialYouThemingMessage = ({
  className,
  children,
  ...props
}: ComponentProps<"div">) => {
  const { messageFrom, messageText } = useMaterialYouTheming();

  return (
    <div
      {...props}
      data-slot="material-you-theming-message"
      className={cn("flex gap-2 px-3 py-4 text-sm", className)}
    >
      {children ?? (
        <>
          <MessageCircle size={18} />
          <strong>{messageFrom}</strong>
          <span className="truncate">{messageText}</span>
        </>
      )}
    </div>
  );
};

export const MaterialYouThemingWallpapers = ({
  className,
  ...props
}: Omit<ComponentProps<"div">, "children">) => {
  const { wallpapers, active, chroma, hint, setActiveId } = useMaterialYouTheming();

  return (
    <div
      {...props}
      data-slot="material-you-theming-wallpapers"
      className={cn("flex justify-center gap-3", className)}
    >
      <ToggleGroup
        aria-label={hint}
        className="flex gap-3"
        value={[active.id]}
        onValueChange={([id]) => {
          if (id !== undefined) {
            setActiveId(id);
          }
        }}
      >
        {wallpapers.map((seed) => (
          <Toggle
            data-slot="material-you-theming-wallpaper"
            key={seed.id}
            type="button"
            aria-label={seed.name}
            value={seed.id}
            className="relative size-14 overflow-hidden rounded-full aria-pressed:outline-2 aria-pressed:outline-offset-2"
          >
            <Bloom seed={seed} chroma={chroma} />
            {seed === active && (
              <Check className="absolute inset-0 m-auto rounded-full bg-white p-1" />
            )}
          </Toggle>
        ))}
      </ToggleGroup>
    </div>
  );
};
