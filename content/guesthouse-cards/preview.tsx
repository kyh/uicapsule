"use client";

import { useMemo } from "react";

import { GuesthouseCards } from "./guesthouse-cards";
import { ExploreCard, HouseNotesCard, RegistrationCard, WelcomeCard } from "./stationery";

export const controls = {
  cardCount: { default: 4, group: "Fan", label: "Cards", max: 4, min: 2, type: "stepper" },
  spread: {
    default: 1,
    group: "Fan",
    label: "Spread",
    max: 1.2,
    min: 0,
    step: 0.05,
    type: "number",
  },
  tilt: { default: 1, group: "Fan", label: "Tilt", max: 3, min: 0, step: 0.1, type: "number" },
  size: {
    default: 1,
    group: "Fan",
    label: "Size",
    max: 1.15,
    min: 0.7,
    step: 0.05,
    type: "number",
  },
  greeting: { default: "For cosy", group: "Copy", label: "Greeting", type: "text" },
  room: { default: "204", group: "Copy", label: "Room", type: "text" },
  guest: { default: "Elena V. Marten", group: "Copy", label: "Guest", type: "text" },
  welcomeColor: { default: "#ffc233", group: "Paper", label: "Welcome", type: "color" },
  exploreColor: { default: "#c65d3b", group: "Paper", label: "Explore", type: "color" },
  registrationColor: { default: "#d1d1c9", group: "Paper", label: "Registration", type: "color" },
  background: { default: "#f4f1ea", group: "Paper", label: "Table", type: "color" },
  grain: {
    default: 0.4,
    group: "Paper",
    label: "Grain",
    max: 1,
    min: 0,
    step: 0.05,
    type: "number",
  },
  duration: {
    default: 0.5,
    group: "Motion",
    label: "Duration (s)",
    max: 1.2,
    min: 0.2,
    step: 0.05,
    type: "number",
  },
  bounce: {
    default: 0.22,
    group: "Motion",
    label: "Bounce",
    max: 0.6,
    min: 0,
    step: 0.02,
    type: "number",
  },
  autoPlay: { default: true, group: "Motion", label: "Auto-shuffle", type: "boolean" },
  interval: {
    default: 2.6,
    group: "Motion",
    label: "Interval (s)",
    max: 8,
    min: 1.4,
    step: 0.2,
    type: "number",
  },
} as const;

interface PreviewProps {
  autoPlay: boolean;
  background: string;
  bounce: number;
  cardCount: number;
  duration: number;
  exploreColor: string;
  grain: number;
  greeting: string;
  guest: string;
  interval: number;
  registrationColor: string;
  room: string;
  size: number;
  spread: number;
  tilt: number;
  welcomeColor: string;
}

const Preview = ({
  autoPlay = controls.autoPlay.default,
  background = controls.background.default,
  bounce = controls.bounce.default,
  cardCount = controls.cardCount.default,
  duration = controls.duration.default,
  exploreColor = controls.exploreColor.default,
  grain = controls.grain.default,
  greeting = controls.greeting.default,
  guest = controls.guest.default,
  interval = controls.interval.default,
  registrationColor = controls.registrationColor.default,
  room = controls.room.default,
  size = controls.size.default,
  spread = controls.spread.default,
  tilt = controls.tilt.default,
  welcomeColor = controls.welcomeColor.default,
}: Partial<PreviewProps>) => {
  const cards = useMemo(
    () =>
      [
        {
          content: <WelcomeCard color={welcomeColor} greeting={[greeting, "days"]} room={room} />,
          id: "welcome",
          label: "Welcome card",
        },
        {
          content: <ExploreCard color={exploreColor} />,
          id: "explore",
          label: "Explore the area",
        },
        {
          content: (
            <RegistrationCard
              color={registrationColor}
              entries={[
                { label: "Guest name", value: guest },
                { label: "Check in", value: "Oct 24, 2026" },
                { label: "Check out", value: "Oct 28, 2026" },
              ]}
            />
          ),
          id: "registration",
          label: "Registration card",
        },
        { content: <HouseNotesCard />, id: "notes", label: "House notes" },
      ].slice(0, cardCount),
    [cardCount, exploreColor, greeting, guest, registrationColor, room, welcomeColor],
  );

  return (
    <main
      className="flex h-dvh items-center justify-center overflow-hidden px-4"
      style={{ backgroundColor: background }}
    >
      <GuesthouseCards
        autoPlay={autoPlay}
        bounce={bounce}
        cards={cards}
        duration={duration}
        grain={grain}
        interval={interval}
        size={size}
        spread={spread}
        tilt={tilt}
      />
    </main>
  );
};

export default Preview;
