"use client";

import {
  MaterialYouTheming,
  MaterialYouThemingSettings,
  MaterialYouThemingTrack,
  MaterialYouThemingMessage,
  MaterialYouThemingWallpapers,
  WALLPAPERS,
} from "./material-you-theming";

export const controls = {
  hueShift: {
    default: 0,
    group: "Theme",
    label: "Hue shift",
    max: 359,
    min: 0,
    step: 1,
    type: "number",
  },
  chroma: {
    default: 1,
    group: "Theme",
    label: "Chroma",
    max: 1.5,
    min: 0.3,
    step: 0.05,
    type: "number",
  },
  duration: {
    default: 0.7,
    group: "Theme",
    label: "Re-theme time",
    max: 2,
    min: 0.1,
    step: 0.05,
    type: "number",
  },
  trackTitle: { default: "In Bloom", group: "Widgets", label: "Track", type: "text" },
  trackArtist: { default: "Solenne", group: "Widgets", label: "Artist", type: "text" },
  messageFrom: { default: "Mia", group: "Widgets", label: "Sender", type: "text" },
  messageText: {
    default: "Meet at the greenhouse?",
    group: "Widgets",
    label: "Message",
    type: "text",
  },
  time: { default: "9:41", group: "Copy", label: "Clock", placeholder: "9:41", type: "text" },
  date: { default: "Mon, Jul 7", group: "Copy", label: "Date", type: "text" },
  hint: {
    default: "Choose a wallpaper",
    group: "Copy",
    label: "Picker accessibility label",
    type: "text",
  },
} as const;

interface PreviewProps {
  chroma: number;
  date: string;
  duration: number;
  hint: string;
  hueShift: number;
  messageFrom: string;
  messageText: string;
  time: string;
  trackArtist: string;
  trackTitle: string;
}

const Preview = ({
  chroma = controls.chroma.default,
  date = controls.date.default,
  duration = controls.duration.default,
  hint = controls.hint.default,
  hueShift = controls.hueShift.default,
  messageFrom = controls.messageFrom.default,
  messageText = controls.messageText.default,
  time = controls.time.default,
  trackArtist = controls.trackArtist.default,
  trackTitle = controls.trackTitle.default,
}: Partial<PreviewProps>) => (
  <main
    className="grid h-dvh place-items-center overflow-hidden bg-[#e6e8e5]"
    style={{ gridTemplateColumns: "100%" }}
  >
    <div style={{ zoom: "min(1, tan(atan2(96vw, 410px)), tan(atan2(96dvh, 510px)))" }}>
      <MaterialYouTheming
        chroma={chroma}
        date={date}
        duration={duration}
        hint={hint}
        messageFrom={messageFrom}
        messageText={messageText}
        time={time}
        trackArtist={trackArtist}
        trackTitle={trackTitle}
        wallpapers={WALLPAPERS.map((wallpaper) => ({
          ...wallpaper,
          hue: (wallpaper.hue + hueShift) % 360,
          hueB: (wallpaper.hueB + hueShift) % 360,
        }))}
      >
        <MaterialYouThemingSettings />
        <MaterialYouThemingTrack />
        <MaterialYouThemingMessage />
        <MaterialYouThemingWallpapers />
      </MaterialYouTheming>
    </div>
  </main>
);

export default Preview;
