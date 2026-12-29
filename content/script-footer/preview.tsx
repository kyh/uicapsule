"use client";

import { ScriptFooter } from "./script-footer";

export const controls = {
  size: {
    default: 300,
    group: "Pen",
    label: "Wordmark width",
    max: 420,
    min: 160,
    step: 10,
    type: "number",
  },
  weight: { default: 1, group: "Pen", label: "Nib", max: 2, min: 0.5, step: 0.05, type: "number" },
  contrast: {
    default: 0.35,
    group: "Pen",
    label: "Pressure",
    max: 0.8,
    min: 0,
    step: 0.05,
    type: "number",
  },
  roughness: {
    default: 0.4,
    group: "Pen",
    label: "Rough edge",
    max: 1,
    min: 0,
    step: 0.05,
    type: "number",
  },
  duration: {
    default: 2.6,
    group: "Pen",
    label: "Writing time",
    max: 6,
    min: 0.8,
    step: 0.1,
    type: "number",
  },
  ink: { default: "#171717", group: "Color", label: "Ink", type: "color" },
  paper: { default: "#fafafa", group: "Color", label: "Paper", type: "color" },
  accent: { default: "#0068d6", group: "Color", label: "Accent", type: "color" },
  tagline: {
    default:
      "The timestamp index for developers. Build seamless auto-skip experiences for intros, outros, and recaps.",
    group: "Copy",
    label: "Tagline",
    placeholder: "One or two lines",
    type: "text",
  },
  signoff: {
    default: "skip the filler",
    group: "Copy",
    label: "Sign-off",
    placeholder: "skip the filler",
    type: "text",
  },
  showTimecode: { default: true, group: "Demo", label: "Timecode", type: "boolean" },
  autoplay: { default: true, group: "Demo", label: "Autoplay", type: "boolean" },
  pace: {
    default: 1.4,
    group: "Demo",
    label: "Pause",
    max: 4,
    min: 0.9,
    step: 0.1,
    type: "number",
  },
  replay: { default: 0, group: "Demo", label: "Write again", type: "action" },
} as const;

interface PreviewProps {
  accent: string;
  autoplay: boolean;
  contrast: number;
  duration: number;
  ink: string;
  pace: number;
  paper: string;
  replay: number;
  roughness: number;
  showTimecode: boolean;
  signoff: string;
  size: number;
  tagline: string;
  weight: number;
}

const Preview = ({
  accent = controls.accent.default,
  autoplay = controls.autoplay.default,
  contrast = controls.contrast.default,
  duration = controls.duration.default,
  ink = controls.ink.default,
  pace = controls.pace.default,
  paper = controls.paper.default,
  replay = controls.replay.default,
  roughness = controls.roughness.default,
  showTimecode = controls.showTimecode.default,
  signoff = controls.signoff.default,
  size = controls.size.default,
  tagline = controls.tagline.default,
  weight = controls.weight.default,
}: Partial<PreviewProps>) => (
  <main className="flex min-h-dvh flex-col justify-center" style={{ backgroundColor: paper }}>
    <ScriptFooter
      key={replay}
      accent={accent}
      autoplay={autoplay}
      contrast={contrast}
      duration={duration}
      ink={ink}
      pace={pace}
      paper={paper}
      roughness={roughness}
      showTimecode={showTimecode}
      signoff={signoff}
      size={size}
      tagline={tagline}
      weight={weight}
    />
  </main>
);

export default Preview;
