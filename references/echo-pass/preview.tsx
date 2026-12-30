"use client";

import { EchoPass } from "./echo-pass";

export const controls = {
  word: { default: "ECHO", group: "Pass", label: "First word", type: "text" },
  secondWord: { default: "SYS", group: "Pass", label: "Second word", type: "text" },
  image: {
    default:
      "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?q=80&w=1000&auto=format&fit=crop",
    group: "Pass",
    label: "Portal",
    type: "image",
  },
  size: {
    default: 1,
    group: "Pass",
    label: "Size",
    max: 1.15,
    min: 0.6,
    step: 0.05,
    type: "number",
  },
  accent: { default: "#0000ff", group: "Color", label: "Accent", type: "color" },
  paper: { default: "#e2e2e2", group: "Color", label: "Paper", type: "color" },
  ink: { default: "#050505", group: "Color", label: "Ink", type: "color" },
  background: { default: "#1a1a1a", group: "Color", label: "Background", type: "color" },
  gravity: {
    default: 5200,
    group: "Lanyard",
    label: "Gravity",
    max: 12_000,
    min: 800,
    step: 100,
    type: "number",
  },
  damping: {
    default: 0.7,
    group: "Lanyard",
    label: "Damping",
    max: 5,
    min: 0.1,
    step: 0.1,
    type: "number",
  },
  breeze: {
    default: 60,
    group: "Lanyard",
    label: "Breeze",
    max: 500,
    min: 0,
    step: 10,
    type: "number",
  },
  echoes: {
    default: 7,
    group: "Echo",
    label: "Outlines",
    max: 12,
    min: 1,
    step: 1,
    type: "number",
  },
  spread: {
    default: 0.3,
    group: "Echo",
    label: "Spread",
    max: 0.8,
    min: 0.1,
    step: 0.02,
    type: "number",
  },
  delay: {
    default: 0.11,
    group: "Echo",
    label: "Delay (s)",
    max: 0.4,
    min: 0.02,
    step: 0.01,
    type: "number",
  },
  hold: {
    default: 3.2,
    group: "Echo",
    label: "Stays open (s)",
    max: 10,
    min: 1,
    step: 0.2,
    type: "number",
  },
  autoPlay: { default: true, group: "Echo", label: "Auto-play", type: "boolean" },
} as const;

interface PreviewProps {
  accent: string;
  autoPlay: boolean;
  background: string;
  breeze: number;
  damping: number;
  delay: number;
  echoes: number;
  gravity: number;
  hold: number;
  image: string;
  ink: string;
  paper: string;
  secondWord: string;
  size: number;
  spread: number;
  word: string;
}

const Preview = ({
  accent = controls.accent.default,
  autoPlay = controls.autoPlay.default,
  background = controls.background.default,
  breeze = controls.breeze.default,
  damping = controls.damping.default,
  delay = controls.delay.default,
  echoes = controls.echoes.default,
  gravity = controls.gravity.default,
  hold = controls.hold.default,
  image = controls.image.default,
  ink = controls.ink.default,
  paper = controls.paper.default,
  secondWord = controls.secondWord.default,
  size = controls.size.default,
  spread = controls.spread.default,
  word = controls.word.default,
}: Partial<PreviewProps>) => (
  <main className="h-dvh">
    <EchoPass
      accent={accent}
      autoPlay={autoPlay}
      background={background}
      breeze={breeze}
      copy={{ image, title: [word, secondWord] }}
      damping={damping}
      delay={delay}
      echoes={echoes}
      gravity={gravity}
      hold={hold}
      ink={ink}
      paper={paper}
      size={size}
      spread={spread}
      strapText={`${word} ${secondWord}`.trim()}
    />
  </main>
);

export default Preview;
