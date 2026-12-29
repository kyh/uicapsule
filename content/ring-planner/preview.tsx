"use client";

import { RingPlanner } from "./ring-planner";

export const controls = {
  today: {
    default: "2024-03-21",
    group: "Pages",
    label: "Opens at",
    options: [
      { label: "January 9", value: "2024-01-09" },
      { label: "February 14", value: "2024-02-14" },
      { label: "March 21", value: "2024-03-21" },
      { label: "April 6", value: "2024-04-06" },
    ],
    type: "select",
  },
  now: { default: "10:43", group: "Pages", label: "Time now", placeholder: "HH:MM", type: "text" },
  months: { default: 5, group: "Pages", label: "Months", max: 7, min: 4, step: 1, type: "number" },
  curl: {
    default: 1,
    group: "Turning",
    label: "Curl",
    max: 1.6,
    min: 0,
    step: 0.05,
    type: "number",
  },
  duration: {
    default: 0.9,
    group: "Turning",
    label: "Turn (s)",
    max: 2.4,
    min: 0.4,
    step: 0.05,
    type: "number",
  },
  riffle: {
    default: 5,
    group: "Turning",
    label: "Leaves per jump",
    max: 8,
    min: 1,
    step: 1,
    type: "number",
  },
  autoplay: { default: true, group: "Turning", label: "Autoplay", type: "boolean" },
  metal: {
    default: "silver",
    group: "Binder",
    label: "Rings",
    options: [
      { label: "Silver", value: "silver" },
      { label: "Brass", value: "brass" },
      { label: "Black", value: "black" },
    ],
    type: "select",
  },
  rings: {
    default: 6,
    group: "Binder",
    label: "Ring count",
    max: 9,
    min: 2,
    step: 1,
    type: "number",
  },
  accent: { default: "#ba6d73", group: "Colors", label: "Accent", type: "color" },
  blush: { default: "#f1baba", group: "Colors", label: "Entry tint", type: "color" },
  paper: { default: "#fdfbf9", group: "Colors", label: "Paper", type: "color" },
  desk: { default: "#eae6e1", group: "Colors", label: "Desk", type: "color" },
} as const;

interface PreviewProps {
  accent: string;
  autoplay: boolean;
  blush: string;
  curl: number;
  desk: string;
  duration: number;
  metal: "silver" | "brass" | "black";
  months: number;
  now: string;
  paper: string;
  riffle: number;
  rings: number;
  today: "2024-01-09" | "2024-02-14" | "2024-03-21" | "2024-04-06";
}

const Preview = ({
  accent = controls.accent.default,
  autoplay = controls.autoplay.default,
  blush = controls.blush.default,
  curl = controls.curl.default,
  desk = controls.desk.default,
  duration = controls.duration.default,
  metal = controls.metal.default,
  months = controls.months.default,
  now = controls.now.default,
  paper = controls.paper.default,
  riffle = controls.riffle.default,
  rings = controls.rings.default,
  today = controls.today.default,
}: Partial<PreviewProps>) => (
  <main className="h-dvh overflow-auto">
    <RingPlanner
      key={`${today}-${months}`}
      accent={accent}
      autoplay={autoplay}
      blush={blush}
      curl={curl}
      desk={desk}
      duration={duration}
      metal={metal}
      months={months}
      now={now}
      paper={paper}
      riffle={riffle}
      rings={rings}
      today={today}
    />
  </main>
);

export default Preview;
